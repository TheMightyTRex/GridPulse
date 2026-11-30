<?php
/**
 * GET api/us_iso.php
 *
 * Live supply and demand from US grid operators (see includes/usiso.php).
 * For now: CAISO (California). Per operator:
 *   latest  { ts, demand, supply: { fuel: MW } }   newest 5-minute reading
 *   series  the last 24 hours, every 5 minutes: { times[], demand[], items: { fuel: [MW] } }
 * MW. Negative values are kept as published (batteries charging, solar at night).
 */
require __DIR__ . '/_bootstrap.php';

$pdo = ukgrid_db();
ukgrid_usiso_ensure_tables($pdo);
$out = ['ok' => true, 'operators' => []];
foreach (['CAISO' => 'California ISO'] as $op => $name) {
    $last = $pdo->prepare("SELECT MAX(ts) FROM iso_live WHERE op = ? AND item <> 'demand'");
    $last->execute([$op]);
    $lastTs = $last->fetchColumn();
    if (!$lastTs) {
        $out['operators'][] = ['op' => $op, 'name' => $name, 'latest' => null, 'series' => null];
        continue;
    }
    $st = $pdo->prepare('SELECT ts, item, mw FROM iso_live WHERE op = ? AND ts > ? - INTERVAL 24 HOUR ORDER BY ts');
    $st->execute([$op, $lastTs]);
    $by = [];
    $items = [];
    foreach ($st->fetchAll(PDO::FETCH_NUM) as [$ts, $item, $mw]) {
        $by[$ts][$item] = (int) $mw;
        if ($item !== 'demand') {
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
    unset($lv['demand']);
    $out['operators'][] = ['op' => $op, 'name' => $name, 'latest' => ['ts' => ukgrid_iso($lastTs), 'demand' => $demand, 'supply' => (object) $lv], 'series' => $series];
}
header('Cache-Control: public, max-age=120');
echo json_encode($out);
