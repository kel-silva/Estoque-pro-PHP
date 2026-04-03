<!-- Seção Movimentações -->
<div id="movimentacoes" class="section">
    <div class="section-header">
        <div>
            <h2>Movimentações</h2>
            <p>Controle de entradas e saídas</p>
        </div>
        <div class="section-actions">
            <input type="date" id="movDataInicio" class="form-control">
            <input type="date" id="movDataFim" class="form-control">
            <button class="btn btn-secondary" onclick="carregarMovimentacoes()" accesskey="f" title="Atalho: Alt+F">
                <i class="fas fa-search"></i> <u>F</u>iltrar
            </button>
            <button class="btn btn-success" onclick="imprimirMovimentacoes()" title="Imprimir Relatório">
                <i class="fas fa-print"></i> Imprimir
            </button>
            <button class="btn btn-warning" onclick="abrirHistoricoAjustes()" title="Ver histórico de ajustes de inventário" style="background:#e67e22;border-color:#e67e22;color:#fff;">
                <i class="fas fa-history"></i> Histórico de Ajustes
            </button>
            <button class="btn btn-primary" onclick="abrirModalMovimentacao()" accesskey="n" title="Atalho: Alt+N">
                <i class="fas fa-plus"></i> <u>N</u>ova Movimentação
            </button>
        </div>
    </div>

    <div class="table-container">
        <table>
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Produto</th>
                    <th>Quantidade</th>
                    <th>Valor Unit.</th>
                    <th>Valor Total</th>
                    <th>Cliente/Fornecedor</th>
                    <th>Ações</th>
                </tr>
            </thead>
            <tbody id="listaMovimentacoes">
                <tr>
                    <td colspan="8" class="empty-state">
                        <i class="fas fa-exchange-alt"></i>
                        <p>Nenhuma movimentação encontrada</p>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <!-- Totalizadores de Movimentações -->
    <div id="totalizadoresMovimentacoes" class="totalizadores-container" style="display: none;">
        <div class="totalizadores-grid">
            <div class="totalizador-card totalizador-entradas" title="Custo dos Produtos Vendidos (CPV): quantidade vendida × preço de custo cadastrado em cada produto">
                <div class="totalizador-icon">
                    <i class="fas fa-tag"></i>
                </div>
                <div class="totalizador-info">
                    <p class="totalizador-label">Custo (C.P.V.) <span class="totalizador-info-icon" title="Custo dos Produtos Vendidos = qtd vendida × preço de custo">ⓘ</span></p>
                    <h3 class="totalizador-valor" id="movTotalEntradas">R$ 0,00</h3>
                    <p class="totalizador-sub" id="movSubEntradas" style="font-size:11px;color:#aaa;margin:2px 0 0 0;">Baseado no preço de custo</p>
                </div>
            </div>

            <div class="totalizador-card totalizador-saidas" title="Total recebido nas vendas (saídas)">
                <div class="totalizador-icon">
                    <i class="fas fa-arrow-up"></i>
                </div>
                <div class="totalizador-info">
                    <p class="totalizador-label">Receita de Vendas</p>
                    <h3 class="totalizador-valor" id="movTotalSaidas">R$ 0,00</h3>
                    <p class="totalizador-sub" id="movSubSaidas" style="font-size:11px;color:#aaa;margin:2px 0 0 0;">Saídas do período</p>
                </div>
            </div>

            <div class="totalizador-card totalizador-saldo" title="Lucro Bruto = Receita de Vendas − Custo dos Produtos Vendidos">
                <div class="totalizador-icon">
                    <i class="fas fa-balance-scale"></i>
                </div>
                <div class="totalizador-info">
                    <p class="totalizador-label">Lucro Bruto</p>
                    <h3 class="totalizador-valor" id="movSaldoTotal">R$ 0,00</h3>
                    <p class="totalizador-status" id="movStatusSaldo"></p>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Movimentação -->
<div id="modalMovimentacao" class="modal">
    <div class="modal-content">
        <div class="modal-header">
            <h3 id="tituloModalMovimentacao">Nova Movimentação</h3>
            <span class="close" onclick="fecharModal('modalMovimentacao')">&times;</span>
        </div>
        <form id="formMovimentacao" onsubmit="salvarMovimentacao(event)">
            <input type="hidden" id="movId" value="">
            <div class="form-group">
                <label>Tipo *</label>
                <select id="movTipo" class="form-control" required onchange="alterarTipoMovimentacao()">
                    <option value="entrada">📥 Entrada</option>
                    <option value="saida">📤 Saída</option>
                    <option value="ajuste">⚖️ Ajuste de Inventário</option>
                </select>
            </div>

            <!-- ── PRODUTO: campo de busca com autocomplete ── -->
            <div class="form-group">
                <label>
                    Produto *
                    <small style="color:#94a3b8;font-size:11px;font-weight:normal;margin-left:6px;"><i class="fas fa-search"></i> Busque por nome ou código de barras</small>
                </label>
                <div class="ac-wrap" id="wrapMovProduto">
                    <div class="ac-input-row">
                        <i class="fas fa-box ac-icon"></i>
                        <input
                            type="text"
                            id="movProdutoSearch"
                            class="ac-input"
                            placeholder="Digite o nome ou código de barras do produto..."
                            autocomplete="off"
                            oninput="acFiltrar('movProduto')"
                            onfocus="acAbrir('movProduto')"
                            title="Digite para buscar produto por nome ou código de barras">
                        <span class="ac-clear" onclick="acLimpar('movProduto')" title="Limpar produto selecionado">
                            <i class="fas fa-times"></i>
                        </span>
                    </div>
                    <input type="hidden" id="movProduto">
                    <div id="dropMovProduto" class="ac-dropdown"></div>
                    <div id="movProdutoInfo" class="ac-selected-info" style="display:none;"></div>
                </div>
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label id="lblMovQuantidade">Quantidade *</label>
                    <input type="number" id="movQuantidade" class="form-control" min="1" required oninput="calcularTotalMovimentacao()" onchange="calcularTotalMovimentacao()">
                </div>
                <div class="form-group">
                    <label>Valor Unitário *</label>
                    <input type="text" id="movValorUnitario" class="form-control" data-mask="dinheiro" required oninput="calcularTotalMovimentacao()" onchange="calcularTotalMovimentacao()" placeholder="0,00">
                </div>
                <div class="form-group">
                    <label>Valor Total *</label>
                    <input type="text" id="movValorTotal" class="form-control" readonly style="background-color: #f8f9fa; font-weight: bold; color: #2ecc71;">
                </div>
            </div>

            <!-- ── FORNECEDOR: campo de busca com autocomplete (apenas ENTRADA) ── -->
            <div class="form-group" id="divFornecedor">
                <label>
                    Fornecedor
                    <small style="color:#94a3b8;font-size:11px;font-weight:normal;margin-left:6px;"><i class="fas fa-search"></i> Busque por nome ou CNPJ</small>
                </label>
                <div class="ac-wrap" id="wrapMovFornecedor">
                    <div class="ac-input-row">
                        <i class="fas fa-truck ac-icon"></i>
                        <input
                            type="text"
                            id="movFornecedorSearch"
                            class="ac-input"
                            placeholder="Digite o nome ou CNPJ do fornecedor..."
                            autocomplete="off"
                            oninput="acFiltrar('movFornecedor')"
                            onfocus="acAbrir('movFornecedor')"
                            title="Digite para buscar fornecedor por nome ou CNPJ">
                        <span class="ac-clear" onclick="acLimpar('movFornecedor')" title="Limpar fornecedor selecionado">
                            <i class="fas fa-times"></i>
                        </span>
                    </div>
                    <input type="hidden" id="movFornecedor">
                    <div id="dropMovFornecedor" class="ac-dropdown"></div>
                    <div id="movFornecedorInfo" class="ac-selected-info" style="display:none;"></div>
                </div>
            </div>

            <!-- ── CLIENTE: campo de busca com autocomplete (apenas SAÍDA) ── -->
            <div class="form-group" id="divCliente" style="display: none;">
                <label>
                    Cliente
                    <small style="color:#94a3b8;font-size:11px;font-weight:normal;margin-left:6px;"><i class="fas fa-search"></i> Busque por nome ou CPF/CNPJ</small>
                </label>
                <div class="ac-wrap" id="wrapMovCliente">
                    <div class="ac-input-row">
                        <i class="fas fa-user ac-icon"></i>
                        <input
                            type="text"
                            id="movClienteSearch"
                            class="ac-input"
                            placeholder="Digite o nome ou CPF/CNPJ do cliente..."
                            autocomplete="off"
                            oninput="acFiltrar('movCliente')"
                            onfocus="acAbrir('movCliente')"
                            title="Digite para buscar cliente por nome ou CPF/CNPJ">
                        <span class="ac-clear" onclick="acLimpar('movCliente')" title="Limpar cliente selecionado">
                            <i class="fas fa-times"></i>
                        </span>
                    </div>
                    <input type="hidden" id="movCliente">
                    <div id="dropMovCliente" class="ac-dropdown"></div>
                    <div id="movClienteInfo" class="ac-selected-info" style="display:none;"></div>
                </div>
            </div>

            <div class="form-group" id="divJustificativa" style="display:none;">
                <label>Justificativa do Ajuste *</label>
                <textarea id="movJustificativa" class="form-control" rows="2" placeholder="Ex: Contagem física revelou diferença — quebra durante transporte"></textarea>
                <small style="color:#e67e22; font-size:11px;"><i class="fas fa-info-circle"></i> Obrigatório. A quantidade informada substituirá o saldo atual do produto.</small>
            </div>

            <div class="form-group">
                <label>Observação</label>
                <textarea id="movObservacao" class="form-control" rows="2"></textarea>
            </div>

            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="fecharModal('modalMovimentacao')" title="Cancelar e fechar sem salvar">Cancelar</button>
                <button type="submit" class="btn btn-primary" title="Registrar movimentação">Salvar</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Histórico de Ajustes de Inventário -->
<div id="modalHistoricoAjustes" class="modal">
    <div class="modal-content" style="max-width: 900px; width: 95%;">
        <div class="modal-header" style="background: linear-gradient(135deg, #e67e22, #d35400); color:#fff;">
            <h3 style="color:#fff;"><i class="fas fa-history"></i> Histórico de Ajustes de Inventário</h3>
            <span class="close" onclick="fecharModal('modalHistoricoAjustes')" style="color:#fff; font-size:1.8rem;">&times;</span>
        </div>
        <div style="padding: 16px;">
            <!-- Filtros -->
            <div style="display:flex; gap:16px; margin-bottom:16px; flex-wrap:wrap; align-items:flex-end;">
                <div style="flex:2; min-width:220px;">
                    <label style="font-size:13px; font-weight:600; color:#555; display:block; margin-bottom:6px;">Filtrar por Produto</label>
                    <select id="filtroAjusteProduto" class="form-control" onchange="carregarHistoricoAjustes()" style="width:100%; font-size:13px; padding:6px 10px; line-height:1.5; min-height:38px;">
                        <option value="">Todos os produtos</option>
                    </select>
                </div>
                <div style="flex:1; min-width:160px;">
                    <label style="font-size:13px; font-weight:600; color:#555; display:block; margin-bottom:6px;">Registros</label>
                    <select id="filtroAjusteLimit" class="form-control" onchange="carregarHistoricoAjustes()" style="width:100%; font-size:13px; padding:6px 10px; line-height:1.5; min-height:38px;">
                        <option value="50">Últimos 50</option>
                        <option value="100" selected>Últimos 100</option>
                        <option value="500">Últimos 500</option>
                        <option value="9999">Todos</option>
                    </select>
                </div>
                <div style="flex-shrink:0;">
                    <button class="btn btn-secondary" onclick="carregarHistoricoAjustes()" title="Atualizar lista de ajustes" style="height:38px; white-space:nowrap;">
                        <i class="fas fa-sync-alt"></i> Atualizar
                    </button>
                </div>
            </div>

            <!-- Estatísticas rápidas -->
            <div id="statsAjustes" style="display:flex; gap:12px; margin-bottom:16px; flex-wrap:wrap;"></div>

            <!-- Tabela -->
            <div style="overflow-x:auto; max-height:420px; overflow-y:auto;">
                <table style="width:100%; border-collapse:collapse; font-size:13px;">
                    <thead>
                        <tr style="background:#f8f9fa; position:sticky; top:0; z-index:1;">
                            <th style="padding:10px 8px; text-align:left; border-bottom:2px solid #dee2e6; white-space:nowrap;">Data/Hora</th>
                            <th style="padding:10px 8px; text-align:left; border-bottom:2px solid #dee2e6;">Produto</th>
                            <th style="padding:10px 8px; text-align:center; border-bottom:2px solid #dee2e6; white-space:nowrap;">Qtd Anterior</th>
                            <th style="padding:10px 8px; text-align:center; border-bottom:2px solid #dee2e6; white-space:nowrap;"></th>
                            <th style="padding:10px 8px; text-align:center; border-bottom:2px solid #dee2e6; white-space:nowrap;">Qtd Nova</th>
                            <th style="padding:10px 8px; text-align:center; border-bottom:2px solid #dee2e6; white-space:nowrap;">Variação</th>
                            <th style="padding:10px 8px; text-align:left; border-bottom:2px solid #dee2e6;">Justificativa</th>
                            <th style="padding:10px 8px; text-align:left; border-bottom:2px solid #dee2e6; white-space:nowrap;">Usuário</th>
                        </tr>
                    </thead>
                    <tbody id="listaHistoricoAjustes">
                        <tr>
                            <td colspan="8" style="text-align:center; padding:30px; color:#999;">
                                <i class="fas fa-spinner fa-spin fa-2x"></i><br>Carregando...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div id="totalAjustesInfo" style="margin-top:10px; font-size:12px; color:#888; text-align:right;"></div>
        </div>
        <div class="modal-footer">
            <button class="btn btn-secondary" onclick="fecharModal('modalHistoricoAjustes')" title="Fechar histórico de ajustes">Fechar</button>
        </div>
    </div>
</div>
