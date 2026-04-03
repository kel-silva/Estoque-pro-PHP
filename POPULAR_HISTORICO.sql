-- ============================================================
-- SCRIPT: POPULAR HISTÓRICO DE PREÇOS PARA PRODUTOS EXISTENTES
-- Execute este script para que todos os produtos apareçam
-- no gráfico de "Evolução de Preços" imediatamente.
-- Só insere para produtos que ainda NÃO têm histórico.
-- ============================================================

-- Garantir que a tabela existe
CREATE TABLE IF NOT EXISTS `historico_precos` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `produto_id` INTEGER NOT NULL,
    `preco_custo` DOUBLE NOT NULL DEFAULT 0,
    `preco_venda` DOUBLE NOT NULL DEFAULT 0,
    `data_registro` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Inserir registro inicial para todos os produtos sem histórico
INSERT INTO historico_precos (produto_id, preco_custo, preco_venda, data_registro)
SELECT 
    p.id,
    p.preco_custo,
    p.preco_venda,
    NOW()
FROM produtos p
WHERE p.id NOT IN (
    SELECT DISTINCT produto_id FROM historico_precos
);

-- Garantir que historico_compras também existe
CREATE TABLE IF NOT EXISTS `historico_compras` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `produto_id` INTEGER NOT NULL,
    `quantidade` INTEGER NOT NULL DEFAULT 1,
    `preco_custo` DOUBLE NOT NULL DEFAULT 0,
    `preco_custo_anterior` DOUBLE DEFAULT 0,
    `fornecedor_id` INTEGER DEFAULT NULL,
    `observacao` TEXT,
    `data_compra` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Confirmar resultado
SELECT 
    p.nome,
    COUNT(hp.id) AS registros_historico,
    p.preco_custo,
    p.preco_venda
FROM produtos p
LEFT JOIN historico_precos hp ON hp.produto_id = p.id
GROUP BY p.id, p.nome, p.preco_custo, p.preco_venda
ORDER BY p.nome;
