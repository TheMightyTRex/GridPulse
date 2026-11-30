<?php
/**
 * Live feeds from US grid operators, for the USA page's "live from the grid
 * operators" section. The EIA (includes/ingest.php, ukgrid_ingest_eia) stays
 * the source for the whole lower 48 states, history and backfill.
 *
 * Job CAISO (added November 2026), every 10 minutes, 3 requests (about 15 KB):
 *   California ISO "Today's Outlook": supply by fuel, demand and CO2
 *   emissions (metric tonnes an hour, from power serving CAISO's load), every
 *   5 minutes, for today (Pacific time). No key. CAISO's terms of use allow
 *   the information to be used provided the California ISO is credited.
 *   https://www.caiso.com/todays-outlook
 *
 * Job EIAREG (added 30 November 2026), every 60 minutes, 2 requests:
 *   the EIA's Hourly Electric Grid Monitor (EIA-930) for the biggest grid
 *   operators other than California: demand and generation by fuel, hourly,
 *   a few hours behind. Uses the same free eia_api_key as the USA page.
 *   ERCOT's own feed blocks visitors from outside the US, and PJM's only
 *   allows internal business use without membership, so both come from
 *   the EIA instead.
 */

/** EIA-930 respondent code => [our code, name, local time zone]. */
function ukgrid_eia_regions(): array
{
    return [
        'PJM' => ['PJM', 'PJM (mid-Atlantic and Midwest)', 'America/New_York'],
        'ERCO' => ['ERCOT', 'ERCOT (most of Texas)', 'America/Chicago'],
        'MISO' => ['MISO', 'MISO (central US)', 'America/Chicago'],
        'SWPP' => ['SPP', 'SPP (southern Great Plains)', 'America/Chicago'],
        'NYIS' => ['NYISO', 'NYISO (New York)', 'America/New_York'],
        'ISNE' => ['ISONE', 'ISO New England', 'America/New_York'],
    ];
}

function ukgrid_ingest_eia_regions(PDO $pdo, array $config, int $timeoutSeconds = 15): array
{
    ukgrid_usiso_ensure_tables($pdo);
    $key = trim((string) ($config['sources']['eia_api_key'] ?? ''));
    if ($key === '' || $key === 'CHANGE-ME') {
        ukgrid_log_ingest('EIAREG', 'OK', 0, 'eia_api_key not set - skipping');
        return ['ok' => true, 'rows' => 0];
    }
    $base = rtrim($config['sources']['eia_base'] ?? 'https://api.eia.gov/v2', '/');
    $regions = ukgrid_eia_regions();
    $resp = implode('', array_map(function ($r) { return '&facets[respondent][]=' . urlencode($r); }, array_keys($regions)));
    $range = '&start=' . gmdate('Y-m-d\TH', time() - 2 * 86400) . '&end=' . gmdate('Y-m-d\TH', time() + 3600);
    $common = '?api_key=' . urlencode($key) . '&frequency=hourly&data[0]=value' . $resp . $range . '&sort[0][column]=period&sort[0][direction]=desc&length=5000';
    $st = $pdo->prepare('INSERT INTO iso_live (op, ts, item, mw) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE mw = VALUES(mw)');
    $n = 0;
    $errors = [];
    $latest = [];
    $dem = ukgrid_http_get_json($base . '/electricity/rto/region-data/data/' . $common . '&facets[type][]=D', $timeoutSeconds);
    if (!is_array($dem['response']['data'] ?? null)) {
        $errors[] = 'demand request failed';
    } else {
        foreach ($dem['response']['data'] as $row) {
            $r = $regions[$row['respondent'] ?? ''] ?? null;
            $ts = ukgrid_eia_period_to_mysql((string) ($row['period'] ?? ''));
            if ($r && $ts && is_numeric($row['value'] ?? null)) {
                $st->execute([$r[0], $ts, 'demand', (int) round((float) $row['value'])]);
                $n++;
            }
        }
    }
    $fuel = ukgrid_http_get_json($base . '/electricity/rto/fuel-type-data/data/' . $common, $timeoutSeconds);
    if (!is_array($fuel['response']['data'] ?? null)) {
        $errors[] = 'generation request failed';
    } else {
        foreach ($fuel['response']['data'] as $row) {
            $r = $regions[$row['respondent'] ?? ''] ?? null;
            $ts = ukgrid_eia_period_to_mysql((string) ($row['period'] ?? ''));
            $f = strtolower(substr((string) ($row['fueltype'] ?? ''), 0, 20));
            if ($r && $ts && $f !== '' && is_numeric($row['value'] ?? null)) {
                $st->execute([$r[0], $ts, $f, (int) round((float) $row['value'])]);
                $n++;
                $latest[$r[0]] = max($latest[$r[0]] ?? '', $ts);
            }
        }
    }
    ksort($latest);
    $msg = implode(', ', array_map(function ($k, $v) { return $k . ' ' . substr($v, 5, 11); }, array_keys($latest), $latest));
    ukgrid_log_ingest('EIAREG', $n ? 'OK' : 'ERROR', $n, trim($msg . ($errors ? '; ' . implode('; ', $errors) . ' (see refresh.log)' : '')));
    return ['ok' => $n > 0, 'rows' => $n];
}

function ukgrid_usiso_ensure_tables(PDO $pdo): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS iso_live (
        op VARCHAR(8) NOT NULL COMMENT 'grid operator, e.g. CAISO',
        ts DATETIME NOT NULL COMMENT 'UTC',
        item VARCHAR(20) NOT NULL COMMENT 'demand, or a fuel as the operator names it',
        mw INT NOT NULL,
        PRIMARY KEY (op, ts, item)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/**
 * "HH:MM,..." rows of a CAISO Today's Outlook CSV into [utc 'Y-m-d H:i:s' => [column => MW]].
 * Times are Pacific (America/Los_Angeles) on $day. Blank cells are skipped.
 */
function ukgrid_caiso_parse(string $csv, string $day): array
{
    $lines = preg_split('/\r?\n/', trim($csv));
    $head = str_getcsv((string) array_shift($lines));
    $tz = new DateTimeZone('America/Los_Angeles');
    $out = [];
    $prev = -1;
    foreach ($lines as $line) {
        $cells = str_getcsv($line);
        if (!preg_match('/^(\d{1,2}):(\d{2})$/', trim($cells[0] ?? ''), $m)) {
            continue;
        }
        $mins = (int) $m[1] * 60 + (int) $m[2];
        if ($mins <= $prev) {
            break; // the demand file ends with tomorrow's 00:00 forecast
        }
        $prev = $mins;
        $t = new DateTime($day . ' 00:00', $tz);
        $t->modify('+' . $mins . ' minutes');
        $ts = gmdate('Y-m-d H:i:s', $t->getTimestamp());
        foreach ($head as $i => $col) {
            if ($i === 0) {
                continue;
            }
            $v = trim($cells[$i] ?? '');
            if ($v !== '' && is_numeric($v)) {
                $out[$ts][trim($col)] = (int) round((float) $v);
            }
        }
    }
    return $out;
}

function ukgrid_ingest_caiso(PDO $pdo, array $config, int $timeoutSeconds = 10): array
{
    ukgrid_usiso_ensure_tables($pdo);
    $base = rtrim((string) ($config['sources']['caiso_base'] ?? 'https://www.caiso.com/outlook/current'), '/') . '/';
    $day = (new DateTime('now', new DateTimeZone('America/Los_Angeles')))->format('Y-m-d');
    $fuel = ukgrid_http_get_raw($base . 'fuelsource.csv', $timeoutSeconds, ['Accept: text/csv']);
    $demand = ukgrid_http_get_raw($base . 'demand.csv', $timeoutSeconds, ['Accept: text/csv']);
    $co2 = ukgrid_http_get_raw($base . 'co2.csv', $timeoutSeconds, ['Accept: text/csv']);
    if ($fuel === null && $demand === null) {
        ukgrid_log_ingest('CAISO', 'ERROR', 0, 'Both CAISO Today\'s Outlook requests failed (see refresh.log)');
        return ['ok' => false];
    }
    // Just after midnight the "current" files can still hold yesterday. If a
    // file has readings later than now, it is not today's: leave it out.
    $limit = gmdate('Y-m-d H:i:s', time() + 600);
    $isToday = function (array $rows) use ($limit) {
        return $rows && max(array_keys($rows)) <= $limit;
    };
    $st = $pdo->prepare('INSERT INTO iso_live (op, ts, item, mw) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE mw = VALUES(mw)');
    $n = 0;
    $latest = null;
    $fuelRows = ($fuel !== null && strpos($fuel, 'Time,') === 0) ? ukgrid_caiso_parse($fuel, $day) : [];
    $demandRows = ($demand !== null && strpos($demand, 'Time,') === 0) ? array_filter(ukgrid_caiso_parse($demand, $day), function ($c) { return isset($c['Current demand']); }) : [];
    if ($isToday($fuelRows)) {
        foreach ($fuelRows as $ts => $cols) {
            foreach ($cols as $col => $mw) {
                $st->execute(['CAISO', $ts, substr(strtolower($col), 0, 20), $mw]);
                $n++;
            }
            $latest = $ts;
        }
    }
    if ($isToday($demandRows)) {
        foreach ($demandRows as $ts => $cols) {
            $st->execute(['CAISO', $ts, 'demand', $cols['Current demand']]);
            $n++;
        }
    }
    // CO2: the sum of every column (tonnes an hour), stored as item "co2".
    $co2Rows = ($co2 !== null && strpos($co2, 'Time,') === 0) ? ukgrid_caiso_parse($co2, $day) : [];
    if ($isToday($co2Rows)) {
        foreach ($co2Rows as $ts => $cols) {
            $st->execute(['CAISO', $ts, 'co2', array_sum($cols)]);
            $n++;
        }
    }
    $pdo->exec("DELETE FROM iso_live WHERE ts < UTC_TIMESTAMP() - INTERVAL 3 DAY");
    ukgrid_log_ingest('CAISO', $n ? 'OK' : 'ERROR', $n, $latest ? 'latest ' . $latest . ' UTC' : 'no rows read');
    return ['ok' => $n > 0, 'rows' => $n];
}
