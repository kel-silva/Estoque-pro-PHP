-- ============================================================
-- SCRIPT: LIMPAR TODOS OS DADOS DE PRODUTOS DO ZERO
-- Execute este script no seu banco de dados MySQL/MariaDB
-- ATENÇÃO: Isso apaga TODOS os produtos, movimentações e históricos!
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Apaga histórico de compras
TRUNCATE TABLE historico_compras;

-- Apaga histórico de preços
TRUNCATE TABLE historico_precos;

-- Apaga todas as movimentações
TRUNCATE TABLE movimentacoes;

-- Apaga todos os produtos
TRUNCATE TABLE produtos;

SET FOREIGN_KEY_CHECKS = 1;

-- Confirmar limpeza
SELECT 'Limpeza concluída!' AS status;
SELECT COUNT(*) AS produtos_restantes FROM produtos;
SELECT COUNT(*) AS movimentacoes_restantes FROM movimentacoes;
SELECT COUNT(*) AS historico_compras_restante FROM historico_compras;
SELECT COUNT(*) AS historico_precos_restante FROM historico_precos;
