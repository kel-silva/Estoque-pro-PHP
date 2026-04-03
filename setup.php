<?php
date_default_timezone_set('America/Sao_Paulo');

$step  = isset($_POST['step']) ? $_POST['step'] : '1';
$error = '';
$success = false;

if ($step === '2') {
    $host   = trim($_POST['host']   ?? '');
    $dbname = trim($_POST['dbname'] ?? '');
    $user   = trim($_POST['user']   ?? '');
    $pass   = trim($_POST['pass']   ?? '');

    try {
        $dsn = "mysql:host={$host};port=3306;dbname={$dbname};charset=utf8mb4";
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4",
        ];
        $db = new PDO($dsn, $user, $pass, $options);

        $db->exec("CREATE TABLE IF NOT EXISTS usuarios (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, username VARCHAR(100) UNIQUE NOT NULL, senha VARCHAR(255) NOT NULL, tipo VARCHAR(20) DEFAULT 'usuario', nivel_admin VARCHAR(20) DEFAULT NULL, ativo TINYINT(1) DEFAULT 1, data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS permissoes (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, dashboard TINYINT(1) DEFAULT 1, produtos TINYINT(1) DEFAULT 1, movimentacoes TINYINT(1) DEFAULT 1, clientes TINYINT(1) DEFAULT 1, fornecedores TINYINT(1) DEFAULT 1, alertas TINYINT(1) DEFAULT 1, administracao TINYINT(1) DEFAULT 0, FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS clientes (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, cpf_cnpj VARCHAR(30), telefone VARCHAR(30), email VARCHAR(255), endereco TEXT, cidade VARCHAR(100), estado VARCHAR(50), cep VARCHAR(20), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS fornecedores (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, cnpj VARCHAR(30), telefone VARCHAR(30), email VARCHAR(255), endereco TEXT, cidade VARCHAR(100), estado VARCHAR(50), cep VARCHAR(20), contato_responsavel VARCHAR(255), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS categorias (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, descricao TEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS produtos (id INT AUTO_INCREMENT PRIMARY KEY, codigo_barras VARCHAR(100), nome VARCHAR(255) NOT NULL, descricao TEXT, categoria_id INT, fornecedor_id INT, preco_custo DECIMAL(15,4) NOT NULL, preco_venda DECIMAL(15,4) NOT NULL, estoque_atual INT DEFAULT 0, estoque_minimo INT DEFAULT 0, foto VARCHAR(255), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (categoria_id) REFERENCES categorias(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS movimentacoes (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, tipo VARCHAR(20) NOT NULL, quantidade INT NOT NULL, valor_unitario DECIMAL(15,4), valor_total DECIMAL(15,4), cliente_id INT, fornecedor_id INT, observacao TEXT, data_movimentacao DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (produto_id) REFERENCES produtos(id), FOREIGN KEY (cliente_id) REFERENCES clientes(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS historico_precos (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, preco_custo DECIMAL(15,4) NOT NULL, preco_venda DECIMAL(15,4) NOT NULL, data_registro DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS historico_compras (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, quantidade INT NOT NULL, preco_custo DECIMAL(15,4) NOT NULL, preco_custo_anterior DECIMAL(15,4), fornecedor_id INT, observacao TEXT, data_compra DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS auditoria_backup (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, usuario_nome VARCHAR(255) NOT NULL, tipo_acao VARCHAR(20) NOT NULL, nome_arquivo VARCHAR(255), data_hora DATETIME DEFAULT CURRENT_TIMESTAMP, ip_address VARCHAR(50), FOREIGN KEY (usuario_id) REFERENCES usuarios(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("CREATE TABLE IF NOT EXISTS configuracoes (chave VARCHAR(100) PRIMARY KEY, valor TEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $db->exec("INSERT IGNORE INTO configuracoes (chave, valor) VALUES ('limite_usuarios', '0')");
        $db->exec("CREATE TABLE IF NOT EXISTS historico_ajustes (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, produto_nome VARCHAR(255), qtd_anterior INT NOT NULL, qtd_nova INT NOT NULL, justificativa TEXT, usuario_id INT, usuario_nome VARCHAR(255), data_ajuste DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

        // Usuarios iniciais
        $stmt = $db->query("SELECT COUNT(*) FROM usuarios");
        if ($stmt->fetchColumn() == 0) {
            $h = password_hash('Admin@2024!', PASSWORD_DEFAULT);
            $s = $db->prepare("INSERT INTO usuarios (nome,username,senha,tipo,nivel_admin) VALUES (?,?,?,?,?)");
            $s->execute(['Administrador do Sistema','admin',$h,'admin','master']);
            $aid = $db->lastInsertId();
            $db->prepare("INSERT INTO permissoes (usuario_id,dashboard,produtos,movimentacoes,clientes,fornecedores,alertas,administracao) VALUES (?,1,1,1,1,1,1,1)")->execute([$aid]);
            $h2 = password_hash('vendedor123', PASSWORD_DEFAULT);
            $s->execute(['Vendedor Exemplo','vendedor',$h2,'usuario',null]);
            $vid = $db->lastInsertId();
            $db->prepare("INSERT INTO permissoes (usuario_id,dashboard,produtos,movimentacoes,clientes,fornecedores,alertas,administracao) VALUES (?,1,1,1,1,0,1,0)")->execute([$vid]);
        }

        // Categorias padrao
        $stmt = $db->query("SELECT COUNT(*) FROM categorias");
        if ($stmt->fetchColumn() == 0) {
            $db->exec("INSERT INTO categorias (nome,descricao) VALUES ('Eletr\xc3\xb4nicos','Produtos eletr\xc3\xb4nicos'),('Alimentos','Produtos aliment\xc3\xadcios'),('Bebidas','Bebidas diversas'),('Limpeza','Produtos de limpeza'),('Higiene','Higiene pessoal')");
        }

        // ── Reescreve database.php com as credenciais CORRETAS ──
        $he = addslashes($host);
        $de = addslashes($dbname);
        $ue = addslashes($user);
        $pe = addslashes($pass);

        $dbFile  = "<?php\n";
        $dbFile .= "date_default_timezone_set('America/Sao_Paulo');\n";
        $dbFile .= "if (!function_exists('nowBrasilia')) {\n";
        $dbFile .= "    function nowBrasilia() {\n";
        $dbFile .= "        \$tz = new DateTimeZone('America/Sao_Paulo');\n";
        $dbFile .= "        \$dt = new DateTime('now', \$tz);\n";
        $dbFile .= "        return \$dt->format('Y-m-d H:i:s');\n";
        $dbFile .= "    }\n}\n\n";
        $dbFile .= "class Database {\n";
        $dbFile .= "    private \$db;\n";
        $dbFile .= "    private \$host    = '{$he}';\n";
        $dbFile .= "    private \$port    = '3306';\n";
        $dbFile .= "    private \$dbname  = '{$de}';\n";
        $dbFile .= "    private \$user    = '{$ue}';\n";
        $dbFile .= "    private \$pass    = '{$pe}';\n";
        $dbFile .= "    private \$charset = 'utf8mb4';\n\n";
        $dbFile .= "    public function __construct() {\n";
        $dbFile .= "        \$dsn = \"mysql:host={\$this->host};port={\$this->port};dbname={\$this->dbname};charset={\$this->charset}\";\n";
        $dbFile .= "        \$options = [\n";
        $dbFile .= "            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,\n";
        $dbFile .= "            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,\n";
        $dbFile .= "            PDO::MYSQL_ATTR_INIT_COMMAND => \"SET NAMES utf8mb4\",\n";
        $dbFile .= "        ];\n";
        $dbFile .= "        \$this->db = new PDO(\$dsn, \$this->user, \$this->pass, \$options);\n";
        $dbFile .= "        \$this->createTables();\n";
        $dbFile .= "    }\n\n";
        $dbFile .= "    private function createTables() {\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS usuarios (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, username VARCHAR(100) UNIQUE NOT NULL, senha VARCHAR(255) NOT NULL, tipo VARCHAR(20) DEFAULT 'usuario', nivel_admin VARCHAR(20) DEFAULT NULL, ativo TINYINT(1) DEFAULT 1, data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS permissoes (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, dashboard TINYINT(1) DEFAULT 1, produtos TINYINT(1) DEFAULT 1, movimentacoes TINYINT(1) DEFAULT 1, clientes TINYINT(1) DEFAULT 1, fornecedores TINYINT(1) DEFAULT 1, alertas TINYINT(1) DEFAULT 1, administracao TINYINT(1) DEFAULT 0, FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS clientes (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, cpf_cnpj VARCHAR(30), telefone VARCHAR(30), email VARCHAR(255), endereco TEXT, cidade VARCHAR(100), estado VARCHAR(50), cep VARCHAR(20), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS fornecedores (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, cnpj VARCHAR(30), telefone VARCHAR(30), email VARCHAR(255), endereco TEXT, cidade VARCHAR(100), estado VARCHAR(50), cep VARCHAR(20), contato_responsavel VARCHAR(255), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS categorias (id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(255) NOT NULL, descricao TEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS produtos (id INT AUTO_INCREMENT PRIMARY KEY, codigo_barras VARCHAR(100), nome VARCHAR(255) NOT NULL, descricao TEXT, categoria_id INT, fornecedor_id INT, preco_custo DECIMAL(15,4) NOT NULL, preco_venda DECIMAL(15,4) NOT NULL, estoque_atual INT DEFAULT 0, estoque_minimo INT DEFAULT 0, foto VARCHAR(255), data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (categoria_id) REFERENCES categorias(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS movimentacoes (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, tipo VARCHAR(20) NOT NULL, quantidade INT NOT NULL, valor_unitario DECIMAL(15,4), valor_total DECIMAL(15,4), cliente_id INT, fornecedor_id INT, observacao TEXT, data_movimentacao DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (produto_id) REFERENCES produtos(id), FOREIGN KEY (cliente_id) REFERENCES clientes(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS historico_precos (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, preco_custo DECIMAL(15,4) NOT NULL, preco_venda DECIMAL(15,4) NOT NULL, data_registro DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS historico_compras (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, quantidade INT NOT NULL, preco_custo DECIMAL(15,4) NOT NULL, preco_custo_anterior DECIMAL(15,4), fornecedor_id INT, observacao TEXT, data_compra DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id), FOREIGN KEY (fornecedor_id) REFERENCES fornecedores(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS auditoria_backup (id INT AUTO_INCREMENT PRIMARY KEY, usuario_id INT NOT NULL, usuario_nome VARCHAR(255) NOT NULL, tipo_acao VARCHAR(20) NOT NULL, nome_arquivo VARCHAR(255), data_hora DATETIME DEFAULT CURRENT_TIMESTAMP, ip_address VARCHAR(50), FOREIGN KEY (usuario_id) REFERENCES usuarios(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS configuracoes (chave VARCHAR(100) PRIMARY KEY, valor TEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->db->exec(\"INSERT IGNORE INTO configuracoes (chave, valor) VALUES ('limite_usuarios', '0')\");\n";
        $dbFile .= "        \$this->db->exec(\"CREATE TABLE IF NOT EXISTS historico_ajustes (id INT AUTO_INCREMENT PRIMARY KEY, produto_id INT NOT NULL, produto_nome VARCHAR(255), qtd_anterior INT NOT NULL, qtd_nova INT NOT NULL, justificativa TEXT, usuario_id INT, usuario_nome VARCHAR(255), data_ajuste DATETIME, FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4\");\n";
        $dbFile .= "        \$this->insertSampleData();\n";
        $dbFile .= "    }\n\n";
        $dbFile .= "    private function insertSampleData() {\n";
        $dbFile .= "        \$stmt = \$this->db->query(\"SELECT COUNT(*) FROM usuarios\");\n";
        $dbFile .= "        if (\$stmt->fetchColumn() == 0) {\n";
        $dbFile .= "            \$senhaHash = password_hash('Admin@2024!', PASSWORD_DEFAULT);\n";
        $dbFile .= "            \$stmt = \$this->db->prepare(\"INSERT INTO usuarios (nome, username, senha, tipo, nivel_admin) VALUES (?, ?, ?, ?, ?)\");\n";
        $dbFile .= "            \$stmt->execute(['Administrador do Sistema', 'admin', \$senhaHash, 'admin', 'master']);\n";
        $dbFile .= "            \$adminId = \$this->db->lastInsertId();\n";
        $dbFile .= "            \$this->db->prepare(\"INSERT INTO permissoes (usuario_id, dashboard, produtos, movimentacoes, clientes, fornecedores, alertas, administracao) VALUES (?, 1, 1, 1, 1, 1, 1, 1)\")->execute([\$adminId]);\n";
        $dbFile .= "            \$senhaU = password_hash('vendedor123', PASSWORD_DEFAULT);\n";
        $dbFile .= "            \$stmt->execute(['Vendedor Exemplo', 'vendedor', \$senhaU, 'usuario', null]);\n";
        $dbFile .= "            \$vId = \$this->db->lastInsertId();\n";
        $dbFile .= "            \$this->db->prepare(\"INSERT INTO permissoes (usuario_id, dashboard, produtos, movimentacoes, clientes, fornecedores, alertas, administracao) VALUES (?, 1, 1, 1, 1, 0, 1, 0)\")->execute([\$vId]);\n";
        $dbFile .= "        }\n";
        $dbFile .= "        \$stmt = \$this->db->query(\"SELECT COUNT(*) FROM categorias\");\n";
        $dbFile .= "        if (\$stmt->fetchColumn() == 0) {\n";
        $dbFile .= "            \$this->db->exec(\"INSERT INTO categorias (nome, descricao) VALUES ('Eletr\xc3\xb4nicos', 'Produtos eletr\xc3\xb4nicos em geral'), ('Alimentos', 'Produtos aliment\xc3\xadcios'), ('Bebidas', 'Bebidas diversas'), ('Limpeza', 'Produtos de limpeza'), ('Higiene', 'Produtos de higiene pessoal')\");\n";
        $dbFile .= "        }\n";
        $dbFile .= "    }\n\n";
        $dbFile .= "    public function getConnection() {\n";
        $dbFile .= "        return \$this->db;\n";
        $dbFile .= "    }\n}\n?>";

        file_put_contents(__DIR__ . '/database.php', $dbFile);
        $success = true;

    } catch (Exception $e) {
        $error = $e->getMessage();
        $step  = '1';
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instalador — Estoque Easy</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',sans-serif;background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
  .card{background:#1e293b;border-radius:20px;padding:44px 40px;width:100%;max-width:500px;box-shadow:0 30px 60px rgba(0,0,0,.6);border:1px solid #334155}
  .logo{text-align:center;margin-bottom:32px}
  .logo .icon{font-size:52px;margin-bottom:8px}
  .logo h1{color:#38bdf8;font-size:26px;font-weight:800}
  .logo p{color:#64748b;font-size:14px;margin-top:6px}
  label{display:block;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:7px;margin-top:20px}
  .input-wrap{position:relative}
  .input-icon{position:absolute;left:13px;top:50%;transform:translateY(-50%);font-size:16px;opacity:.5;pointer-events:none}
  input{width:100%;padding:12px 14px 12px 38px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#f1f5f9;font-size:14px;outline:none;transition:.2s}
  input:focus{border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,.12)}
  .hint{color:#475569;font-size:11.5px;margin-top:5px;padding-left:2px}
  hr{border:none;border-top:1px solid #334155;margin:28px 0 0}
  button{width:100%;padding:15px;margin-top:24px;background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:700;cursor:pointer;transition:.2s;letter-spacing:.3px}
  button:hover{opacity:.88;transform:translateY(-2px);box-shadow:0 8px 20px rgba(99,102,241,.35)}
  .error{background:rgba(127,29,29,.6);border:1px solid #ef4444;color:#fca5a5;padding:14px 16px;border-radius:10px;margin-bottom:20px;font-size:13px;line-height:1.5}
  .success-box{text-align:center}
  .big-check{font-size:72px;margin-bottom:12px;display:block}
  .success-box h2{color:#4ade80;font-size:24px;font-weight:800;margin-bottom:8px}
  .success-box .sub{color:#64748b;font-size:14px;margin-bottom:24px;line-height:1.6}
  .cred-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 22px}
  .cred-card{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px 14px;text-align:left}
  .cred-card .lbl{color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.5px;font-weight:700}
  .cred-card .val{color:#f1f5f9;font-size:15px;font-weight:700;margin-top:3px;font-family:monospace}
  .btn-ir{display:block;padding:15px;background:linear-gradient(135deg,#22c55e,#16a34a);color:#fff;border-radius:12px;text-decoration:none;font-weight:800;font-size:16px;transition:.2s;text-align:center}
  .btn-ir:hover{opacity:.88;transform:translateY(-2px)}
  .warning-box{display:flex;align-items:flex-start;gap:10px;background:rgba(124,45,18,.5);border:1px solid #f97316;color:#fed7aa;padding:12px 14px;border-radius:10px;font-size:12.5px;margin-top:14px;line-height:1.5;text-align:left}
</style>
</head>
<body>
<?php if ($success): ?>
<div class="card">
  <div class="success-box">
    <span class="big-check">&#x2705;</span>
    <h2>Instalacao concluida!</h2>
    <p class="sub">Banco configurado, tabelas criadas e <strong>database.php</strong> atualizado com suas credenciais com sucesso.</p>
    <div class="cred-grid">
      <div class="cred-card"><div class="lbl">Login admin</div><div class="val">admin</div></div>
      <div class="cred-card"><div class="lbl">Senha admin</div><div class="val">Admin@2024!</div></div>
      <div class="cred-card"><div class="lbl">Login vendedor</div><div class="val">vendedor</div></div>
      <div class="cred-card"><div class="lbl">Senha vendedor</div><div class="val">vendedor123</div></div>
    </div>
    <a class="btn-ir" href="index.php">&#x1F680; Entrar no sistema agora</a>
    <div class="warning-box">
      <span style="font-size:18px">&#x26A0;&#xFE0F;</span>
      <span><strong>Importante:</strong> Apos acessar o sistema, <strong>delete o arquivo setup.php</strong> pelo File Manager do InfinityFree. Deixa-lo acessivel e um risco de seguranca.</span>
    </div>
  </div>
</div>
<?php else: ?>
<div class="card">
  <div class="logo">
    <div class="icon">&#x1F4E6;</div>
    <h1>Estoque Easy</h1>
    <p>Assistente de instalacao — InfinityFree</p>
  </div>
  <?php if ($error): ?>
  <div class="error">&#x274C; <strong>Erro de conexao:</strong><br><?= htmlspecialchars($error) ?></div>
  <?php endif; ?>
  <form method="POST">
    <input type="hidden" name="step" value="2">
    <label>MySQL Host</label>
    <div class="input-wrap">
      <span class="input-icon">&#x1F310;</span>
      <input name="host" placeholder="ex: sql300.infinityfree.com" required value="<?= htmlspecialchars($_POST['host'] ?? '') ?>">
    </div>
    <div class="hint">Painel InfinityFree &rarr; MySQL Databases &rarr; MySQL Hostname</div>
    <label>Nome do Banco de Dados</label>
    <div class="input-wrap">
      <span class="input-icon">&#x1F4BE;</span>
      <input name="dbname" placeholder="ex: if0_41426814_estoque" required value="<?= htmlspecialchars($_POST['dbname'] ?? '') ?>">
    </div>
    <div class="hint">Lista de MySQL Databases no painel</div>
    <label>Usuario MySQL</label>
    <div class="input-wrap">
      <span class="input-icon">&#x1F464;</span>
      <input name="user" placeholder="ex: if0_41426814" required value="<?= htmlspecialchars($_POST['user'] ?? '') ?>">
    </div>
    <label>Senha MySQL</label>
    <div class="input-wrap">
      <span class="input-icon">&#x1F512;</span>
      <input name="pass" type="password" placeholder="Senha definida no painel InfinityFree">
    </div>
    <hr>
    <button type="submit">&#x26A1; Instalar e configurar agora</button>
  </form>
</div>
<?php endif; ?>
</body>
</html>
