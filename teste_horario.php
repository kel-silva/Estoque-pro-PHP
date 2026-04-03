<?php
// ============================================================
// TESTE DE HORÁRIO - Mostra hora de Brasília buscada da internet
// Acesse: http://localhost/estoquesql/teste_horario.php
// ============================================================

function nowBrasilia() {
    $ctx = stream_context_create(['http' => ['timeout' => 2, 'ignore_errors' => true]]);
    $json = @file_get_contents('http://worldtimeapi.org/api/timezone/America/Sao_Paulo', false, $ctx);
    if ($json) {
        $data = json_decode($json, true);
        if (!empty($data['datetime'])) {
            try {
                $dt = new DateTime($data['datetime']);
                return ['hora' => $dt->format('Y-m-d H:i:s'), 'fonte' => '🌐 Internet (worldtimeapi.org)'];
            } catch (Exception $e) {}
        }
    }
    return [
        'hora' => gmdate('Y-m-d H:i:s', time() - (3 * 3600)),
        'fonte' => '⚡ Fallback UTC-3 (sem internet)'
    ];
}

$resultado = nowBrasilia();
header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html><html><head><meta charset="utf-8">
<title>Teste Horário Brasília</title>
<style>body{font-family:Arial;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#1a1a2e;}
.box{background:#16213e;color:#fff;padding:40px;border-radius:16px;text-align:center;box-shadow:0 0 30px rgba(0,200,150,0.2);}
h1{color:#00c896;margin-bottom:10px;}
.hora{font-size:2.5em;font-weight:bold;color:#00e5b0;margin:20px 0;}
.fonte{color:#aaa;font-size:0.9em;}
.servidor{color:#888;font-size:0.8em;margin-top:15px;}
</style></head><body>
<div class="box">
  <h1>🕐 Horário de Brasília</h1>
  <div class="hora"><?= $resultado['hora'] ?></div>
  <div class="fonte">Fonte: <?= $resultado['fonte'] ?></div>
  <div class="servidor">
    Servidor PHP: <?= date('Y-m-d H:i:s') ?> (fuso: <?= date_default_timezone_get() ?>)<br>
    UTC puro: <?= gmdate('Y-m-d H:i:s') ?><br>
    Cálculo GMT-3: <?= gmdate('Y-m-d H:i:s', time()-10800) ?>
  </div>
</div>
</body></html>
