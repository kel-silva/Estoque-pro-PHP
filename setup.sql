-- ============================================================
--  SETUP INICIAL - Sistema de Estoque Pro (MySQL)
--
--  Este arquivo e OPCIONAL — o sistema cria o banco
--  automaticamente ao ser acessado pela primeira vez.
--
--  Use apenas se quiser criar o banco manualmente no
--  HeidiSQL (Laragon) ou phpMyAdmin (Hostinger).
-- ============================================================

CREATE DATABASE IF NOT EXISTS `estoque`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `estoque`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `usuarios` (
    `id`           INT AUTO_INCREMENT PRIMARY KEY,
    `nome`         VARCHAR(200) NOT NULL,
    `username`     VARCHAR(100) UNIQUE NOT NULL,
    `senha`        VARCHAR(255) NOT NULL,
    `tipo`         VARCHAR(20)  DEFAULT 'usuario',
    `nivel_admin`  VARCHAR(20)  DEFAULT NULL,
    `ativo`        TINYINT(1)   DEFAULT 1,
    `protegido`    TINYINT(1)   DEFAULT 0 COMMENT 'Admin Master: nao pode ser excluido',
    `data_cadastro` DATETIME    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `permissoes` (
    `id`            INT AUTO_INCREMENT PRIMARY KEY,
    `usuario_id`    INT NOT NULL,
    `dashboard`     TINYINT(1) DEFAULT 1,
    `produtos`      TINYINT(1) DEFAULT 1,
    `movimentacoes` TINYINT(1) DEFAULT 1,
    `clientes`      TINYINT(1) DEFAULT 1,
    `fornecedores`  TINYINT(1) DEFAULT 1,
    `alertas`       TINYINT(1) DEFAULT 1,
    `administracao` TINYINT(1) DEFAULT 0,
    FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `clientes` (
    `id`           INT AUTO_INCREMENT PRIMARY KEY,
    `nome`         VARCHAR(200) NOT NULL,
    `cpf_cnpj`     VARCHAR(20),
    `telefone`     VARCHAR(20),
    `email`        VARCHAR(150),
    `endereco`     VARCHAR(300),
    `cidade`       VARCHAR(100),
    `estado`       VARCHAR(2),
    `cep`          VARCHAR(10),
    `data_cadastro` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `fornecedores` (
    `id`                  INT AUTO_INCREMENT PRIMARY KEY,
    `nome`                VARCHAR(200) NOT NULL,
    `cnpj`                VARCHAR(20),
    `telefone`            VARCHAR(20),
    `email`               VARCHAR(150),
    `endereco`            VARCHAR(300),
    `cidade`              VARCHAR(100),
    `estado`              VARCHAR(2),
    `cep`                 VARCHAR(10),
    `contato_responsavel` VARCHAR(200),
    `data_cadastro`       DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `categorias` (
    `id`        INT AUTO_INCREMENT PRIMARY KEY,
    `nome`      VARCHAR(100) NOT NULL,
    `descricao` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `produtos` (
    `id`             INT AUTO_INCREMENT PRIMARY KEY,
    `codigo_barras`  VARCHAR(50),
    `nome`           VARCHAR(200) NOT NULL,
    `descricao`      TEXT,
    `categoria_id`   INT,
    `fornecedor_id`  INT,
    `preco_custo`    DOUBLE NOT NULL,
    `preco_venda`    DOUBLE NOT NULL,
    `estoque_atual`  INT DEFAULT 0,
    `estoque_minimo` INT DEFAULT 0,
    `foto`           VARCHAR(300),
    `data_cadastro`  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`categoria_id`)  REFERENCES `categorias`(`id`),
    FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `movimentacoes` (
    `id`                INT AUTO_INCREMENT PRIMARY KEY,
    `produto_id`        INT NOT NULL,
    `tipo`              VARCHAR(10) NOT NULL,
    `quantidade`        INT NOT NULL,
    `valor_unitario`    DOUBLE,
    `valor_total`       DOUBLE,
    `cliente_id`        INT,
    `fornecedor_id`     INT,
    `observacao`        TEXT,
    `data_movimentacao` DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`produto_id`)    REFERENCES `produtos`(`id`),
    FOREIGN KEY (`cliente_id`)    REFERENCES `clientes`(`id`),
    FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `historico_precos` (
    `id`            INT AUTO_INCREMENT PRIMARY KEY,
    `produto_id`    INT NOT NULL,
    `preco_custo`   DOUBLE NOT NULL,
    `preco_venda`   DOUBLE NOT NULL,
    `data_registro` DATETIME,
    FOREIGN KEY (`produto_id`) REFERENCES `produtos`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `historico_compras` (
    `id`                   INT AUTO_INCREMENT PRIMARY KEY,
    `produto_id`           INT NOT NULL,
    `quantidade`           INT NOT NULL,
    `preco_custo`          DOUBLE NOT NULL,
    `preco_custo_anterior` DOUBLE,
    `fornecedor_id`        INT,
    `observacao`           TEXT,
    `data_compra`          DATETIME,
    FOREIGN KEY (`produto_id`)    REFERENCES `produtos`(`id`),
    FOREIGN KEY (`fornecedor_id`) REFERENCES `fornecedores`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `auditoria_backup` (
    `id`           INT AUTO_INCREMENT PRIMARY KEY,
    `usuario_id`   INT NOT NULL,
    `usuario_nome` VARCHAR(200) NOT NULL,
    `tipo_acao`    VARCHAR(20)  NOT NULL,
    `nome_arquivo` VARCHAR(300),
    `data_hora`    DATETIME DEFAULT CURRENT_TIMESTAMP,
    `ip_address`   VARCHAR(45),
    FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;

-- Credenciais padrao:
--   Admin Master: usuario=admin    / senha=Admin@2024!  (protegido, nao pode ser excluido)
--   Vendedor:     usuario=vendedor / senha=vendedor123
