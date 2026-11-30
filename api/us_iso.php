<?php
/**
 * GET api/us_iso.php
 *
 * Live supply and demand from US grid operators (see includes/usiso.php):
 * CAISO from its own 5-minute feed, and PJM, ERCOT, MISO, SPP, NYISO and
 * ISO-NE from the EIA's hourly data (source "EIA", a few hours behind;
 * fuels use EIA codes such as ng, col, nuc, wat, sun, wnd). Per operator:
 *   latest  { ts, demand, co2_t_per_h, supply: { fuel: MW } }   newest reading
 *           (co2_t_per_h: CAISO only, CO2 from power serving its load, tonnes an hour)
 *   series  the last 24 hours, every 5 minutes: { times[], demand[], items: { fuel: [MW] } }
 * MW. Negative values are kept as published (batteries charging, solar at night).
 */
require __DIR__ . '/_bootstrap.php';

$pdo = ukgrid_db();
ukgrid_usiso_ensure_tables($pdo);
$out = ['ok' => true, 'operators' => []];
$ops = ['CAISO' => ['California ISO', 'CAISO', 'America/Los_Angeles']];
foreach (ukgrid_eia_regions() as $r) {
    $ops[$r[0]] = [$r[1], 'EIA', $r[2]];
}
foreach ($ops as $op => [$name, $source, $tz]) {
    // The newest time with at least half the usual number of fuels, so an
    // hour the EIA has only partly published is not shown as the latest.
    $cnt = $pdo->prepare("SELECT ts, COUNT(*) FROM iso_live WHERE op = ? AND item NOT IN ('demand', 'co2') AND ts > UTC_TIMESTAMP() - INTERVAL 3 DAY GROUP BY ts ORDER BY ts DESC");
    $cnt->execute([$op]);
    $rowsN = $cnt->fetchAll(PDO::FETCH_NUM);
    $maxN = $rowsN ? max(array_map(function ($r) { return (int) $r[1]; }, $rowsN)) : 0;
    $lastTs = null;
    foreach ($rowsN as [$ts, $c]) {
        if ((int) $c * 2 >= $maxN) {
            $lastTs = $ts;
            break;
        }
    }
    if (!$lastTs) {
        $out['operators'][] = ['op' => $op, 'name' => $name, 'source' => $source, 'tz' => $tz, 'latest' => null, 'series' => null];
        continue;
    }
    $st = $pdo->prepare('SELECT ts, item, mw FROM iso_live WHERE op = ? AND ts > ? - INTERVAL 24 HOUR ORDER BY ts');
    $st->execute([$op, $lastTs]);
    $by = [];
    $items = [];
    foreach ($st->fetchAll(PDO::FETCH_NUM) as [$ts, $item, $mw]) {
        $by[$ts][$item] = (int) $mw;
        if ($item !== 'demand' && $item !== 'co2') {
            $items[$item] = true;
        }
    }
    $series = ['times' => [], 'demand' => [], 'items' => []];
    foreach (array_keys($items) as $i) {
        $series['items'][$i] = [];
    }
    foreach ($by as $ts => $vals) {
        if ($ts > $lastTs) {
            continue;
        }
        $series['times'][] = ukgrid_iso($ts);
        $series['demand'][] = $vals['demand'] ?? null;
        foreach (array_keys($items) as $i) {
            $series['items'][$i][] = $vals[$i] ?? null;
        }
    }
    $lv = $by[$lastTs] ?? [];
    $demand = $lv['demand'] ?? null;
    $co2 = $lv['co2'] ?? null;
    unset($lv['demand'], $lv['co2']);
    $out['operators'][] = ['op' => $op, 'name' => $name, 'source' => $source, 'tz' => $tz, 'latest' => ['ts' => ukgrid_iso($lastTs), 'demand' => $demand, 'co2_t_per_h' => $co2, 'supply' => (object) $lv], 'series' => $series];
}
header('Cache-Control: public, max-age=120');
echo json_encode($out);
