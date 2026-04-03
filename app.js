// API Base URL
const API_URL = 'api.php';
let chartLucro = null;
let chartMovimentacoes = null;
let chartTopProdutos = null;

// ─── Arrays globais para autocomplete de movimentações ───────
let _movProdutos     = [];   // { id, nome, codigo_barras, preco_custo, preco_venda, estoque_atual }
let _movClientes     = [];   // { id, nome, cpf_cnpj }
let _movFornecedores = [];   // { id, nome, cnpj }

// ─────────────────────────────────────────────────────────────
// HELPER: arredondamento monetário seguro
// Resolve imprecisão de ponto flutuante com preços em centavos.
// Ex: 3 × 0,01 em JS = 0.030000000000000002 → arredMoeda corrige para 0.03
// ─────────────────────────────────────────────────────────────
function arredMoeda(valor, casas) {
    casas = casas === undefined ? 4 : casas;
    var fator = Math.pow(10, casas);
    return Math.round(valor * fator) / fator;
}

// =============================================
// FUNÇÃO DE NOTIFICAÇÃO (toast) - GLOBAL
// =============================================
function mostrarNotificacao(mensagem, tipo) {
    tipo = tipo || 'success';
    var antigas = document.querySelectorAll('.notificacao-toast');
    antigas.forEach(function(n) { n.remove(); });

    var toast = document.createElement('div');
    toast.className = 'notificacao-toast';

    var cores = {
        success: { bg: '#28a745', icon: '✅' },
        error:   { bg: '#dc3545', icon: '❌' },
        warning: { bg: '#ffc107', icon: '⚠️' },
        info:    { bg: '#17a2b8', icon: 'ℹ️' }
    };
    var cor = cores[tipo] || cores.success;

    toast.style.cssText = 'position:fixed;top:20px;right:20px;background:' + cor.bg + ';color:#fff;padding:14px 20px;border-radius:8px;box-shadow:0 4px 15px rgba(0,0,0,0.3);z-index:99999;font-size:15px;font-weight:600;max-width:380px;display:flex;align-items:center;gap:10px;animation:slideInRight 0.3s ease;';

    if (!document.getElementById('toast-style')) {
        var style = document.createElement('style');
        style.id = 'toast-style';
        style.textContent = '@keyframes slideInRight{from{transform:translateX(120%);opacity:0}to{transform:translateX(0);opacity:1}}@keyframes slideOutRight{from{transform:translateX(0);opacity:1}to{transform:translateX(120%);opacity:0}}';
        document.head.appendChild(style);
    }

    toast.innerHTML = '<span>' + cor.icon + '</span><span>' + mensagem + '</span>';
    document.body.appendChild(toast);

    setTimeout(function() {
        toast.style.animation = 'slideOutRight 0.3s ease forwards';
        setTimeout(function() { toast.remove(); }, 300);
    }, 3500);
}
// =============================================

let appInicializado = false;

// Aguardar autenticação antes de inicializar
function inicializarApp() {
    if (appInicializado) {
        return;
    }
    appInicializado = true;

    // Configurar datas padrão (último mês) apenas se os elementos existirem
    const hoje = new Date();
    const mesPassado = new Date(hoje.getFullYear(), hoje.getMonth() - 1, hoje.getDate());

    const dataInicio = document.getElementById('dataInicio');
    const dataFim = document.getElementById('dataFim');
    const movDataInicio = document.getElementById('movDataInicio');
    const movDataFim = document.getElementById('movDataFim');

    if (dataInicio) dataInicio.valueAsDate = mesPassado;
    if (dataFim) dataFim.valueAsDate = hoje;
    if (movDataInicio) movDataInicio.valueAsDate = mesPassado;
    if (movDataFim) movDataFim.valueAsDate = hoje;

    // Inicializar máscaras de dinheiro
    inicializarMascarasDinheiro();

    // Carregar dados APENAS após autenticação completa
    carregarDashboard();
    carregarCategorias();
    carregarProdutos();
    carregarClientes();
    carregarFornecedores();
    carregarEstoqueBaixo();
}

// NÃO inicializar automaticamente - aguardar chamada do auth-app.js
// A inicialização será feita APENAS quando a autenticação estiver completa

// NAVEGAÇÃO
function showSection(section) {
    // Verificar permissão (se a função existir do auth-app.js)
    if (typeof verificarPermissaoSecao === 'function' && !verificarPermissaoSecao(section)) {
        alert('Você não tem permissão para acessar esta seção');
        return;
    }

    // Fechar sidebar automaticamente em dispositivos móveis
    if (window.innerWidth <= 768) {
        document.getElementById('sidebar').classList.remove('active');
        const overlay = document.getElementById('sidebarOverlay');
        if (overlay) overlay.classList.remove('active');
    }

    // Remover active de todas as seções
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    // Ativar seção selecionada (sem prefixo 'section-')
    const sectionElement = document.getElementById(section);
    if (sectionElement) {
        sectionElement.classList.add('active');
    }

    // Ativar link do menu correspondente à seção
    const navLinkAtivo = document.querySelector(`.nav-link[onclick*="'${section}'"]`);
    if (navLinkAtivo) {
        navLinkAtivo.classList.add('active');
    } else if (event && event.target) {
        const closest = event.target.closest('.nav-link');
        if (closest) closest.classList.add('active');
    }

    // Atualizar título
    const titles = {
        'dashboard': 'Dashboard',
        'produtos': 'Produtos',
        'movimentacoes': 'Movimentações',
        'clientes': 'Clientes',
        'fornecedores': 'Fornecedores',
        'alertas': 'Alertas de Estoque',
        'administracao': 'Administração'
    };
    document.getElementById('pageTitle').textContent = titles[section] || section;

    // Recarregar dados se necessário
    if (section === 'movimentacoes') {
        carregarMovimentacoes();
        if (!window._movFornecedores || window._movFornecedores.length === 0) carregarFornecedores();
        if (!window._movClientes || window._movClientes.length === 0) carregarClientes();
    } else if (section === 'alertas') {
        carregarEstoqueBaixo();
    } else if (section === 'administracao' && typeof carregarUsuarios === 'function') {
        carregarUsuarios();
        controlarBotoesBackup(); // Controlar visibilidade dos botões de backup/restore
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.toggle('active');
    if (overlay) overlay.classList.toggle('active');
}

// DASHBOARD
async function carregarDashboard() {
    try {
        const response = await fetch(`${API_URL}?endpoint=dashboard_resumo`);
        const data = await response.json();

        if (document.getElementById('totalProdutos')) {
            document.getElementById('totalProdutos').textContent = data.total_produtos || 0;
        }
        if (document.getElementById('totalEntradas')) {
            document.getElementById('totalEntradas').textContent = data.total_entradas || 0;
        }
        if (document.getElementById('totalSaidas')) {
            document.getElementById('totalSaidas').textContent = data.total_saidas || 0;
        }
        if (document.getElementById('produtosBaixos')) {
            document.getElementById('produtosBaixos').textContent = data.produtos_estoque_baixo || 0;
        }
        if (document.getElementById('badgeAlertas')) {
            document.getElementById('badgeAlertas').textContent = data.produtos_estoque_baixo || 0;
        }

        // === Painel Financeiro 30 dias (CPV correto) ===
        const receita = parseFloat(data.receita_30d) || 0;
        const cpv     = parseFloat(data.cpv_30d)     || 0;
        const lucro   = parseFloat(data.lucro_30d)   || 0;
        const margem  = parseFloat(data.margem_30d)  || 0;

        const elReceita = document.getElementById('dashReceita30');
        const elCPV     = document.getElementById('dashCPV30');
        const elLucro   = document.getElementById('dashLucro30');
        const elMargem  = document.getElementById('dashMargem30');
        const elLucroCard = document.getElementById('dashLucroCard');

        if (elReceita) elReceita.textContent = formatarMoeda(receita);
        if (elCPV)     elCPV.textContent     = formatarMoeda(cpv);
        if (elLucro)   elLucro.textContent   = formatarMoeda(Math.abs(lucro));

        if (elMargem) {
            if (lucro > 0) {
                elMargem.textContent = `✓ Margem: ${margem}%`;
                elMargem.style.color = '#2ecc71';
            } else if (lucro < 0) {
                elMargem.textContent = `✗ Prejuízo: ${margem}%`;
                elMargem.style.color = '#e74c3c';
            } else {
                elMargem.textContent = 'Sem vendas no período';
                elMargem.style.color = '#95a5a6';
            }
        }
        if (elLucroCard) {
            elLucroCard.classList.remove('dash-fin-lucro', 'dash-fin-prejuizo');
            elLucroCard.classList.add(lucro >= 0 ? 'dash-fin-lucro' : 'dash-fin-prejuizo');
        }

        // Carregar gráficos
        carregarGraficos();
    } catch (error) {
        console.error('Erro ao carregar dashboard:', error);
    }
}

// Carregar gráficos do dashboard
async function carregarGraficos() {
    try {
        // Gráfico de movimentações
        const responseMovimentacoes = await fetch(`${API_URL}?endpoint=dashboard_movimentacoes_mes`);
        const dataMovimentacoes = await responseMovimentacoes.json();

        const ctxMov = document.getElementById('chartMovimentacoes');
        if (ctxMov) {
            if (chartMovimentacoes) {
                chartMovimentacoes.destroy();
            }

            chartMovimentacoes = new Chart(ctxMov.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: ['Entradas', 'Saídas'],
                    datasets: [{
                        label: 'Quantidade',
                        data: [dataMovimentacoes.entradas || 0, dataMovimentacoes.saidas || 0],
                        backgroundColor: [
                            'rgba(46, 204, 113, 0.6)',
                            'rgba(231, 76, 60, 0.6)'
                        ],
                        borderColor: [
                            'rgba(46, 204, 113, 1)',
                            'rgba(231, 76, 60, 1)'
                        ],
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }

        // Gráfico de top produtos
        const responseTopProdutos = await fetch(`${API_URL}?endpoint=dashboard_top_produtos`);
        const dataTopProdutos = await responseTopProdutos.json();

        const ctxTop = document.getElementById('chartTopProdutos');
        if (ctxTop && dataTopProdutos.length > 0) {
            if (chartTopProdutos) {
                chartTopProdutos.destroy();
            }

            chartTopProdutos = new Chart(ctxTop.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: dataTopProdutos.map(p => p.nome),
                    datasets: [{
                        data: dataTopProdutos.map(p => p.total_vendido),
                        backgroundColor: [
                            'rgba(255, 99, 132, 0.6)',
                            'rgba(54, 162, 235, 0.6)',
                            'rgba(255, 206, 86, 0.6)',
                            'rgba(75, 192, 192, 0.6)',
                            'rgba(153, 102, 255, 0.6)'
                        ],
                        borderColor: [
                            'rgba(255, 99, 132, 1)',
                            'rgba(54, 162, 235, 1)',
                            'rgba(255, 206, 86, 1)',
                            'rgba(75, 192, 192, 1)',
                            'rgba(153, 102, 255, 1)'
                        ],
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    } catch (error) {
        console.error('Erro ao carregar gráficos:', error);
    }
}

async function atualizarGrafico() {
    const dataInicio = document.getElementById('dataInicio').value;
    const dataFim = document.getElementById('dataFim').value;

    try {
        const response = await fetch(`${API_URL}?endpoint=dashboard_lucro&data_inicio=${dataInicio}&data_fim=${dataFim}`);
        const data = await response.json();

        const labels = data.map(d => formatarData(d.data));
        const vendas = data.map(d => parseFloat(d.vendas || 0));
        const lucro = data.map(d => parseFloat(d.lucro || 0));

        const ctx = document.getElementById('chartLucro').getContext('2d');

        if (chartLucro) {
            chartLucro.destroy();
        }

        chartLucro = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Vendas',
                        data: vendas,
                        borderColor: '#3498db',
                        backgroundColor: 'rgba(52, 152, 219, 0.1)',
                        tension: 0.4,
                        fill: true
                    },
                    {
                        label: 'Lucro',
                        data: lucro,
                        borderColor: '#2ecc71',
                        backgroundColor: 'rgba(46, 204, 113, 0.1)',
                        tension: 0.4,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                label += formatarMoeda(context.parsed.y);
                                return label;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return 'R$ ' + value.toFixed(2);
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Erro ao carregar gráfico:', error);
    }
}

// PRODUTOS
async function carregarCategorias() {
    try {
        const response = await fetch(`${API_URL}?endpoint=categorias`);
        const categorias = await response.json();

        const select = document.getElementById('produtoCategoria');
        select.innerHTML = '<option value="">Selecione...</option>';
        categorias.forEach(cat => {
            select.innerHTML += `<option value="${cat.id}">${cat.nome}</option>`;
        });
    } catch (error) {
        console.error('Erro ao carregar categorias:', error);
    }
}

let _mostrarInativos = false;
let _mostrarInativosClientes = false;
let _mostrarInativosFornecedores = false;

async function carregarProdutos() {
    try {
        const url = _mostrarInativos ? `${API_URL}?endpoint=produtos&mostrar_inativos=1` : `${API_URL}?endpoint=produtos`;
        const response = await fetch(url);
        const produtos = await response.json();

        const tbody = document.getElementById('listaProdutos');
        tbody.innerHTML = '';

        if (produtos.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state">
                        <i class="fas fa-box-open"></i>
                        <p>Nenhum produto cadastrado</p>
                    </td>
                </tr>
            `;
            return;
        }

        produtos.forEach(produto => {
            const estoqueClass = produto.estoque_atual <= produto.estoque_minimo ? 'estoque-baixo' : 'estoque-ok';
            const estoqueText = produto.estoque_atual <= produto.estoque_minimo ?
                `${produto.estoque_atual} (BAIXO!)` : produto.estoque_atual;
            const rowStyle = produto.ativo == 0 ? 'opacity:0.5;background:#f9f9f9;' : '';
            const inativoBadge = produto.ativo == 0 ? '<span style="background:#e74c3c;color:#fff;font-size:10px;padding:1px 6px;border-radius:10px;margin-left:6px;">INATIVO</span>' : '';
            const descricaoSafe = (produto.descricao || '').replace(/"/g, '&quot;');

            tbody.innerHTML += `
                <tr data-descricao="${descricaoSafe}" style="${rowStyle}">
                    <td>
                        ${produto.foto ?
                            `<img src="${produto.foto}" class="produto-foto" alt="${produto.nome}">` :
                            `<div class="produto-foto" style="background: #ecf0f1; display: flex; align-items: center; justify-content: center;">
                                <i class="fas fa-image" style="color: #95a5a6;"></i>
                            </div>`
                        }
                    </td>
                    <td>${produto.codigo_barras || '-'}</td>
                    <td><strong>${produto.nome}</strong>${inativoBadge}${produto.descricao ? `<br><small style="color:#888;font-size:11px;">${produto.descricao.substring(0,60)}${produto.descricao.length>60?'...':''}</small>` : ''}</td>
                    <td>${produto.categoria_nome || '-'}</td>
                    <td><span class="estoque-badge ${estoqueClass}">${estoqueText}</span></td>
                    <td>${formatarMoeda(produto.preco_custo)}</td>
                    <td>${formatarMoeda(produto.preco_venda)}</td>
                    <td>
                        ${produto.ativo == 0 ? `
                        <button class="btn btn-sm" title="Reativar Produto" style="background:#27ae60;color:#fff;margin-bottom:4px;display:block;" onclick="toggleAtivoProduto(${produto.id}, 1)">
                            <i class="fas fa-redo"></i> Reativar
                        </button>` : `
                        ${produto.estoque_atual <= produto.estoque_minimo ? `
                        <button class="btn btn-sm btn-repor" title="Repor Estoque" style="display:block;margin-bottom:4px;" onclick="abrirModalReposicao(${produto.id}, '${produto.nome.replace(/'/g,"\\'")}', ${produto.preco_custo}, ${produto.preco_venda})">
                            <i class="fas fa-cart-plus"></i> Repor
                        </button>` : ''}
                        <button class="btn btn-sm" title="Ver gráfico de evolução de preços" style="background:#8e44ad;color:#fff;" onclick="verGraficoPrecos(${produto.id}, '${produto.nome.replace(/'/g,"\\'")}')">
                            <i class="fas fa-chart-line"></i>
                        </button>
                        <button class="btn btn-sm btn-primary" title="Editar produto" onclick="editarProduto(${produto.id})">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" title="Excluir produto (será inativado se possuir movimentações)" onclick="excluirProduto(${produto.id})">
                            <i class="fas fa-trash"></i>
                        </button>`}
                    </td>
                </tr>
            `;
        });

        // Guardar dados de produtos ativos no array global p/ autocomplete de movimentações
        window._movProdutos = produtos.filter(p => p.ativo != 0).map(p => ({
            id: p.id,
            nome: p.nome,
            codigo_barras: p.codigo_barras || '',
            preco_custo: p.preco_custo,
            preco_venda: p.preco_venda,
            estoque_atual: parseInt(p.estoque_atual) || 0
        }));
    } catch (error) {
        console.error('Erro ao carregar produtos:', error);
    }
}

function filtrarProdutos() {
    const busca = document.getElementById('searchProduto').value.toLowerCase().trim();
    const linhas = document.querySelectorAll('#listaProdutos tr');

    linhas.forEach(linha => {
        const textoVisivel = linha.textContent.toLowerCase();
        const descricao = (linha.getAttribute('data-descricao') || '').toLowerCase();
        const encontrado = textoVisivel.includes(busca) || descricao.includes(busca);
        linha.style.display = encontrado ? '' : 'none';
    });
}

function abrirModalProduto(id = null) {
    document.getElementById('modalProdutoTitulo').textContent = id ? 'Editar Produto' : 'Novo Produto';

    // APENAS fazer reset se for NOVO produto (id null)
    if (!id) {
        document.getElementById('formProduto').reset();
        document.getElementById('previewProdutoFoto').style.display = 'none';
    }

    document.getElementById('produtoId').value = id || '';

    // Bloquear Estoque Atual na edição — só movimentações alteram o estoque
    const campoEstoque = document.getElementById('produtoEstoqueAtual');
    const dicaEstoque  = document.getElementById('dicaEstoqueAtual');
    if (id) {
        campoEstoque.setAttribute('readonly', 'readonly');
        campoEstoque.style.background   = '#f0f0f0';
        campoEstoque.style.cursor       = 'not-allowed';
        campoEstoque.title              = 'Use Movimentações para alterar o estoque';
        if (dicaEstoque) dicaEstoque.style.display = 'flex';
    } else {
        campoEstoque.removeAttribute('readonly');
        campoEstoque.style.background   = '';
        campoEstoque.style.cursor       = '';
        campoEstoque.title              = '';
        if (dicaEstoque) dicaEstoque.style.display = 'none';
    }

    document.getElementById('modalProduto').classList.add('active');

    // Reinicializar máscaras de dinheiro após abrir o modal
    setTimeout(() => inicializarMascarasDinheiro(), 100);
}

async function editarProduto(id) {
    try {
        console.log('Editando produto ID:', id);
        const response = await fetch(`${API_URL}?endpoint=produtos&id=${id}`);

        if (!response.ok) {
            throw new Error('Erro na resposta da API: ' + response.status);
        }

        const produto = await response.json();
        console.log('Produto recebido:', produto);

        // Verificar se recebemos um produto válido
        if (!produto || !produto.id) {
            throw new Error('Produto não encontrado ou dados inválidos');
        }

        // Preencher campos do formulário
        document.getElementById('produtoId').value = produto.id;
        document.getElementById('produtoCodigoBarras').value = produto.codigo_barras || '';
        document.getElementById('produtoNome').value = produto.nome || '';
        document.getElementById('produtoDescricao').value = produto.descricao || '';
        document.getElementById('produtoCategoria').value = produto.categoria_id || '';
        document.getElementById('produtoFornecedor').value = produto.fornecedor_id || '';
        document.getElementById('produtoPrecoCusto').value = numero_para_dinheiro(produto.preco_custo || 0);
        document.getElementById('produtoPrecoVenda').value = numero_para_dinheiro(produto.preco_venda || 0);
        document.getElementById('produtoEstoqueAtual').value = produto.estoque_atual || 0;
        document.getElementById('produtoEstoqueMinimo').value = produto.estoque_minimo || 0;
        document.getElementById('produtoFotoPath').value = produto.foto || '';

        // Exibir foto se existir
        if (produto.foto) {
            const preview = document.getElementById('previewProdutoFoto');
            preview.src = produto.foto;
            preview.style.display = 'block';
        } else {
            document.getElementById('previewProdutoFoto').style.display = 'none';
        }

        // Abrir modal
        console.log('Abrindo modal...');
        abrirModalProduto(id);
    } catch (error) {
        console.error('Erro ao carregar produto:', error);
        alert('Erro ao carregar produto: ' + error.message);
    }
}

async function salvarProduto(event) {
    event.preventDefault();

    // Validar fornecedor obrigatório
    const fornecedor = document.getElementById('produtoFornecedor').value;
    if (!fornecedor) {
        alert('Por favor, selecione um fornecedor!');
        document.getElementById('produtoFornecedor').focus();
        return;
    }

    const id = document.getElementById('produtoId').value;
    let fotoPath = document.getElementById('produtoFotoPath').value;

    // Upload da foto se houver
    const fotoInput = document.getElementById('produtoFoto');
    if (fotoInput.files.length > 0) {
        const formData = new FormData();
        formData.append('foto', fotoInput.files[0]);

        try {
            const uploadResponse = await fetch('upload.php', {
                method: 'POST',
                body: formData
            });
            const uploadResult = await uploadResponse.json();

            if (uploadResult.success) {
                fotoPath = uploadResult.path;
            }
        } catch (error) {
            console.error('Erro ao fazer upload da foto:', error);
        }
    }

    const data = {
        id: id,
        codigo_barras: document.getElementById('produtoCodigoBarras').value,
        nome: document.getElementById('produtoNome').value,
        descricao: document.getElementById('produtoDescricao').value,
        categoria_id: document.getElementById('produtoCategoria').value || null,
        fornecedor_id: document.getElementById('produtoFornecedor').value || null,
        preco_custo: dinheiro_para_numero(document.getElementById('produtoPrecoCusto').value),
        preco_venda: dinheiro_para_numero(document.getElementById('produtoPrecoVenda').value),
        estoque_atual: Math.max(0, parseInt(document.getElementById('produtoEstoqueAtual').value) || 0),
        estoque_minimo: Math.max(0, parseInt(document.getElementById('produtoEstoqueMinimo').value) || 0),
        foto: fotoPath
    };

    // VALIDAÇÃO: Preço de venda não pode ser menor que preço de custo
    if (data.preco_venda > 0 && data.preco_custo > 0 && data.preco_venda < data.preco_custo) {
        alert('❌ Preço de Venda inválido!\n\nO preço de venda (R$ ' + data.preco_venda.toFixed(2).replace('.', ',') + ') não pode ser menor que o preço de custo (R$ ' + data.preco_custo.toFixed(2).replace('.', ',') + ').\n\nCorija o preço de venda antes de salvar.');
        document.getElementById('produtoPrecoVenda').focus();
        return;
    }

    try {
        const method = id ? 'PUT' : 'POST';
        const response = await fetch(`${API_URL}?endpoint=produtos`, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            alert('Produto salvo com sucesso!');
            fecharModal('modalProduto');
            carregarProdutos();
            carregarDashboard();
            carregarEstoqueBaixo(); // atualiza alertas em tempo real
        } else {
            // BUG FIX: exibir mensagem de erro da API
            alert(result.error || 'Erro ao salvar produto! Verifique os dados e tente novamente.');
        }
    } catch (error) {
        console.error('Erro ao salvar produto:', error);
        alert('Erro ao salvar produto!');
    }
}

async function excluirProduto(id) {
    if (!confirm('Deseja excluir este produto?\n\nSe ele possuir movimentações vinculadas, será INATIVADO (oculto da lista) em vez de excluído para preservar o histórico financeiro.')) return;

    try {
        const response = await fetch(`${API_URL}?endpoint=produtos&id=${id}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            if (result.inativado) {
                mostrarNotificacao('Produto inativado (possui histórico financeiro). Use "Mostrar Inativos" para reativá-lo.', 'warning');
            } else {
                mostrarNotificacao('Produto excluído com sucesso!', 'success');
            }
            carregarProdutos();
            carregarDashboard();
            carregarEstoqueBaixo();
        } else {
            alert('⚠️ ' + (result.error || 'Não foi possível excluir o produto.'));
        }
    } catch (error) {
        console.error('Erro ao excluir produto:', error);
        alert('Erro ao excluir produto!');
    }
}

async function toggleAtivoProduto(produtoId, novoAtivo) {
    const acao = novoAtivo ? 'reativar' : 'inativar';
    if (!confirm(`Deseja ${acao} este produto?`)) return;
    try {
        const resp = await fetch(`${API_URL}?endpoint=toggle_ativo_produto`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ produto_id: produtoId, ativo: novoAtivo })
        });
        const data = await resp.json();
        if (data.success) {
            mostrarNotificacao(data.message, 'success');
            carregarProdutos();
            carregarDashboard();
            carregarEstoqueBaixo();
        } else {
            alert('Erro: ' + (data.error || 'Falha na operação'));
        }
    } catch(e) {
        alert('Erro de conexão: ' + e.message);
    }
}

function toggleMostrarInativos() {
    _mostrarInativos = !_mostrarInativos;
    const btn = document.getElementById('btnMostrarInativos');
    if (btn) {
        btn.style.background = _mostrarInativos ? '#e74c3c' : '#95a5a6';
        btn.innerHTML = _mostrarInativos
            ? '<i class="fas fa-eye-slash"></i> Ocultar Inativos'
            : '<i class="fas fa-eye"></i> Mostrar Inativos';
    }
    carregarProdutos();
}

function previewFoto(event) {
    const preview = document.getElementById('previewProdutoFoto');
    const file = event.target.files[0];

    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

function previewFotoFornecedor(event) {
    const preview = document.getElementById('previewFornecedorFoto');
    const file = event.target.files[0];

    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

// MOVIMENTAÇÕES
async function carregarMovimentacoes() {
    const dataInicio = document.getElementById('movDataInicio').value;
    const dataFim = document.getElementById('movDataFim').value;

    try {
        let url = `${API_URL}?endpoint=movimentacoes`;
        if (dataInicio && dataFim) {
            url += `&data_inicio=${dataInicio}&data_fim=${dataFim}`;
        }

        const response = await fetch(url);
        const movimentacoes = await response.json();

        const tbody = document.getElementById('listaMovimentacoes');
        tbody.innerHTML = '';

        if (movimentacoes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state">
                        <i class="fas fa-exchange-alt"></i>
                        <p>Nenhuma movimentação encontrada</p>
                    </td>
                </tr>
            `;
            // Esconder totalizadores se não houver movimentações
            document.getElementById('totalizadoresMovimentacoes').style.display = 'none';
            return;
        }

        // Variáveis para calcular totais
        let totalEntradas = 0;   // valor pago nas entradas (compras de estoque)
        let totalSaidas = 0;     // valor recebido nas saídas (vendas)
        let totalCustoCPV = 0;   // custo dos produtos vendidos (qtd x preco_custo)

        movimentacoes.forEach(mov => {
            const tipoClass = mov.tipo === 'entrada' ? 'tipo-entrada' : mov.tipo === 'ajuste' ? 'tipo-ajuste' : 'tipo-saida';
            const tipoText  = mov.tipo === 'entrada' ? 'ENTRADA' : mov.tipo === 'ajuste' ? 'AJUSTE' : 'SAÍDA';
            const pessoa    = mov.tipo === 'entrada' ? mov.fornecedor_nome : mov.tipo === 'ajuste' ? (mov.observacao || '-') : mov.cliente_nome;

            // Calcular totais - converter string para número corretamente
            let valorTotal = 0;
            if (typeof mov.valor_total === 'string') {
                valorTotal = parseFloat(mov.valor_total.replace(/[R$\s]/g, '').replace(',', '.')) || 0;
            } else {
                valorTotal = parseFloat(mov.valor_total) || 0;
            }

            const qtd = parseFloat(mov.quantidade) || 0;
            // Usa custo_unitario_momento (custo real no momento da venda) se disponível,
            // caso contrário cai para produto_preco_custo (fallback para registros antigos)
            const precoCusto = parseFloat(mov.custo_unitario_momento) || parseFloat(mov.produto_preco_custo) || 0;

            if (mov.tipo === 'entrada') {
                totalEntradas = arredMoeda(totalEntradas + arredMoeda(valorTotal, 4), 4);
            } else if (mov.tipo === 'saida') {
                totalSaidas   = arredMoeda(totalSaidas   + arredMoeda(valorTotal, 4), 4);
                // CPV = quantidade vendida × preço de custo do produto
                // arredMoeda evita acúmulo de erro float com preços em centavos
                totalCustoCPV = arredMoeda(totalCustoCPV + arredMoeda(qtd * precoCusto, 4), 4);
            }

            // Badge de margem para saídas
            let margemBadge = '';
            if (mov.tipo === 'saida' && precoCusto > 0) {
                const custoLinha = arredMoeda(qtd * precoCusto, 4);
                const lucroBruto = arredMoeda(valorTotal - custoLinha, 4);
                const margemPct  = valorTotal > 0 ? ((lucroBruto / valorTotal) * 100).toFixed(1) : 0;
                const badgeClass = lucroBruto >= 0 ? 'margem-positiva' : 'margem-negativa';
                const sinal      = lucroBruto >= 0 ? '+' : '';
                margemBadge = `<span class="margem-badge ${badgeClass}" title="Custo: ${formatarMoeda(custoLinha)} | Lucro bruto: ${formatarMoeda(lucroBruto)}">${sinal}${margemPct}%</span>`;
            }

            tbody.innerHTML += `
                <tr>
                    <td>${formatarDataHoraBrasil(mov.data_movimentacao)}</td>
                    <td><span class="tipo-badge ${tipoClass}">${tipoText}</span></td>
                    <td>${mov.produto_nome}</td>
                    <td>${mov.quantidade}</td>
                    <td>${formatarMoeda(mov.valor_unitario)}</td>
                    <td><strong>${formatarMoeda(mov.valor_total)}</strong>${margemBadge}</td>
                    <td>${pessoa || '-'}</td>
                    <td>
                        <button class="btn btn-sm btn-primary" title="Editar movimentação" onclick="editarMovimentacao(${mov.id})">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" title="Excluir movimentação" onclick="excluirMovimentacao(${mov.id})">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        });

        // Saldo real = Receita de Vendas - Custo dos Produtos Vendidos (CPV)
        const saldo = totalSaidas - totalCustoCPV;

        // Atualizar totalizadores
        const elemTotalEntradas = document.getElementById('movTotalEntradas');
        const elemTotalSaidas   = document.getElementById('movTotalSaidas');
        const elemSaldoTotal    = document.getElementById('movSaldoTotal');
        const elemSubEntradas   = document.getElementById('movSubEntradas');
        const elemSubSaidas     = document.getElementById('movSubSaidas');

        // === Lógica adaptativa do card de custo ===
        const qtdSaidas   = movimentacoes.filter(m => m.tipo === 'saida').length;
        const qtdEntradas = movimentacoes.filter(m => m.tipo === 'entrada').length;
        const labelEntradas = document.querySelector('.totalizador-entradas .totalizador-label');

        if (qtdSaidas === 0 && qtdEntradas > 0) {
            // Só tem entradas: mostrar total de compras como valor principal
            if (elemTotalEntradas) elemTotalEntradas.textContent = formatarMoeda(totalEntradas);
            if (labelEntradas) labelEntradas.innerHTML = 'Total Compras <span class="totalizador-info-icon" title="Valor total das entradas (compras de estoque)">ⓘ</span>';
            if (elemSubEntradas) {
                elemSubEntradas.textContent = 'Entradas de estoque';
                elemSubEntradas.style.color = '#888';
            }
        } else if (qtdSaidas > 0) {
            // Tem vendas: mostrar CPV real
            if (elemTotalEntradas) elemTotalEntradas.textContent = formatarMoeda(totalCustoCPV);
            if (labelEntradas) labelEntradas.innerHTML = 'Custo (C.P.V.) <span class="totalizador-info-icon" title="Custo dos Produtos Vendidos = qtd vendida × preço de custo">ⓘ</span>';
            if (elemSubEntradas) {
                if (totalEntradas > 0) {
                    elemSubEntradas.textContent = `Compras: ${formatarMoeda(totalEntradas)}`;
                } else {
                    elemSubEntradas.textContent = 'Baseado no preço de custo';
                }
                elemSubEntradas.style.color = '#aaa';
            }
        } else {
            if (elemTotalEntradas) elemTotalEntradas.textContent = formatarMoeda(0);
            if (elemSubEntradas) elemSubEntradas.textContent = 'Sem movimentações';
        }

        if (elemTotalSaidas)   elemTotalSaidas.textContent   = formatarMoeda(totalSaidas);
        if (elemSaldoTotal)    elemSaldoTotal.textContent    = formatarMoeda(Math.abs(saldo));

        if (elemSubSaidas) {
            elemSubSaidas.textContent = qtdSaidas > 0 ? `${qtdSaidas} venda(s)` : 'Sem vendas';
        }

        // Saldo: só faz sentido calcular lucro quando houver vendas (saídas)
        // Se só há entradas, Lucro Bruto = 0 (ainda não vendeu nada)
        const saldoFinal = qtdSaidas > 0 ? saldo : 0;
        if (elemSaldoTotal) elemSaldoTotal.textContent = formatarMoeda(Math.abs(saldoFinal));

        // Atualizar status do saldo
        const statusSaldo = document.getElementById('movStatusSaldo');
        const totalizadorSaldo = document.querySelector('.totalizador-saldo');

        if (saldoFinal > 0) {
            statusSaldo.textContent = '✓ Lucro';
            statusSaldo.style.color = '#2ecc71';
            totalizadorSaldo.classList.remove('prejuizo');
            totalizadorSaldo.classList.add('lucro');
        } else if (saldoFinal < 0) {
            // Só entradas = investimento em estoque, não é "prejuízo" de vendas
            if (qtdSaidas === 0 && qtdEntradas > 0) {
                statusSaldo.textContent = '📦 Estoque adquirido';
                statusSaldo.style.color = '#3498db';
                totalizadorSaldo.classList.remove('lucro', 'prejuizo');
            } else {
                statusSaldo.textContent = '✗ Prejuízo';
                statusSaldo.style.color = '#e74c3c';
                totalizadorSaldo.classList.remove('lucro');
                totalizadorSaldo.classList.add('prejuizo');
            }
        } else {
            if (qtdEntradas > 0 && qtdSaidas === 0) {
                statusSaldo.textContent = '📦 Aguardando vendas';
                statusSaldo.style.color = '#3498db';
            } else {
                statusSaldo.textContent = '= Equilibrado';
                statusSaldo.style.color = '#95a5a6';
            }
            totalizadorSaldo.classList.remove('lucro', 'prejuizo');
        }

        // Mostrar totalizadores
        document.getElementById('totalizadoresMovimentacoes').style.display = 'block';

    } catch (error) {
        console.error('Erro ao carregar movimentações:', error);
    }
}

async function imprimirMovimentacoes() {
    const dataInicio = document.getElementById('movDataInicio').value;
    const dataFim = document.getElementById('movDataFim').value;

    try {
        let url = `${API_URL}?endpoint=movimentacoes`;
        if (dataInicio && dataFim) {
            url += `&data_inicio=${dataInicio}&data_fim=${dataFim}`;
        }

        const response = await fetch(url);
        const movimentacoes = await response.json();

        // Calcular totais
        let totalEntradas = 0;
        let totalSaidas = 0;

        movimentacoes.forEach(mov => {
            let valorTotal = 0;
            if (typeof mov.valor_total === 'string') {
                valorTotal = parseFloat(mov.valor_total.replace(/[R$\s]/g, '').replace(',', '.')) || 0;
            } else {
                valorTotal = parseFloat(mov.valor_total) || 0;
            }

            if (mov.tipo === 'entrada') {
                totalEntradas = arredMoeda(totalEntradas + arredMoeda(valorTotal, 4), 4);
            } else if (mov.tipo === 'saida') {
                totalSaidas = arredMoeda(totalSaidas + arredMoeda(valorTotal, 4), 4);
            }
        });

        const saldo = arredMoeda(totalSaidas - totalEntradas, 4);

        // Gerar HTML para impressão
        const periodoTexto = dataInicio && dataFim
            ? `Período: ${formatarDataBrasil(dataInicio)} a ${formatarDataBrasil(dataFim)}`
            : 'Todas as Movimentações';

        let htmlImpressao = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>Relatório de Movimentações</title>
                <style>
                    @media print {
                        @page { margin: 1cm; }
                        body { margin: 0; }
                    }

                    * { margin: 0; padding: 0; box-sizing: border-box; }

                    body {
                        font-family: 'Segoe UI', Arial, sans-serif;
                        padding: 20px;
                        background: white;
                        color: #2c3e50;
                    }

                    .header {
                        text-align: center;
                        margin-bottom: 30px;
                        padding-bottom: 20px;
                        border-bottom: 3px solid #3498db;
                    }

                    .header h1 {
                        color: #2c3e50;
                        font-size: 28px;
                        margin-bottom: 8px;
                        font-weight: 600;
                    }

                    .header p {
                        color: #7f8c8d;
                        font-size: 14px;
                        margin-top: 5px;
                    }

                    .periodo {
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                        color: white;
                        padding: 12px 20px;
                        border-radius: 8px;
                        text-align: center;
                        margin-bottom: 25px;
                        font-weight: 500;
                        font-size: 15px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-bottom: 25px;
                        background: white;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                        border-radius: 8px;
                        overflow: hidden;
                    }

                    thead {
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                        color: white;
                    }

                    th {
                        padding: 14px 12px;
                        text-align: left;
                        font-weight: 600;
                        font-size: 13px;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                    }

                    td {
                        padding: 12px;
                        border-bottom: 1px solid #ecf0f1;
                        font-size: 13px;
                    }

                    tbody tr:hover {
                        background-color: #f8f9fa;
                    }

                    tbody tr:last-child td {
                        border-bottom: none;
                    }

                    .tipo-badge {
                        padding: 5px 12px;
                        border-radius: 20px;
                        font-size: 11px;
                        font-weight: 600;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                        display: inline-block;
                    }

                    .tipo-entrada {
                        background-color: #d4edda;
                        color: #155724;
                    }

                    .tipo-saida {
                        background-color: #f8d7da;
                        color: #721c24;
                    }

                    .resumo {
                        background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
                        padding: 20px;
                        border-radius: 8px;
                        margin-top: 25px;
                    }

                    .resumo-grid {
                        display: grid;
                        grid-template-columns: repeat(3, 1fr);
                        gap: 15px;
                        margin-bottom: 15px;
                    }

                    .resumo-item {
                        background: white;
                        padding: 15px;
                        border-radius: 8px;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                    }

                    .resumo-item h4 {
                        color: #7f8c8d;
                        font-size: 12px;
                        font-weight: 500;
                        margin-bottom: 8px;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                    }

                    .resumo-item .valor {
                        font-size: 22px;
                        font-weight: 700;
                        color: #2c3e50;
                    }

                    .resumo-item.entradas .valor { color: #27ae60; }
                    .resumo-item.saidas .valor { color: #e74c3c; }
                    .resumo-item.saldo.lucro .valor { color: #2ecc71; }
                    .resumo-item.saldo.prejuizo .valor { color: #e74c3c; }

                    .footer {
                        margin-top: 30px;
                        padding-top: 15px;
                        border-top: 2px solid #ecf0f1;
                        text-align: center;
                        color: #95a5a6;
                        font-size: 12px;
                    }

                    .vazio {
                        text-align: center;
                        padding: 40px;
                        color: #95a5a6;
                    }

                    .vazio i {
                        font-size: 48px;
                        margin-bottom: 15px;
                        opacity: 0.3;
                    }

                    @media print {
                        .resumo-grid {
                            break-inside: avoid;
                        }

                        tbody tr {
                            break-inside: avoid;
                        }
                    }
                </style>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
            </head>
            <body>
                <div class="header">
                    <h1><i class="fas fa-exchange-alt"></i> Relatório de Movimentações</h1>
                    <p>Sistema de Controle de Estoque - PDV Profissional</p>
                </div>

                <div class="periodo">
                    <i class="fas fa-calendar-alt"></i> ${periodoTexto}
                </div>
        `;

        if (movimentacoes.length === 0) {
            htmlImpressao += `
                <div class="vazio">
                    <i class="fas fa-inbox"></i>
                    <p>Nenhuma movimentação encontrada para o período selecionado.</p>
                </div>
            `;
        } else {
            htmlImpressao += `
                <table>
                    <thead>
                        <tr>
                            <th>Data/Hora</th>
                            <th>Tipo</th>
                            <th>Produto</th>
                            <th style="text-align: center;">Qtd.</th>
                            <th style="text-align: right;">Valor Unit.</th>
                            <th style="text-align: right;">Valor Total</th>
                            <th>Cliente/Fornecedor</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            movimentacoes.forEach(mov => {
                const tipoClass = mov.tipo === 'entrada' ? 'tipo-entrada' : mov.tipo === 'ajuste' ? 'tipo-ajuste' : 'tipo-saida';
                const tipoText  = mov.tipo === 'entrada' ? 'ENTRADA' : mov.tipo === 'ajuste' ? 'AJUSTE' : 'SAÍDA';
                const pessoa    = mov.tipo === 'entrada' ? mov.fornecedor_nome : mov.tipo === 'ajuste' ? (mov.observacao || '-') : mov.cliente_nome;

                htmlImpressao += `
                    <tr>
                        <td>${formatarDataHoraBrasil(mov.data_movimentacao)}</td>
                        <td><span class="tipo-badge ${tipoClass}">${tipoText}</span></td>
                        <td><strong>${mov.produto_nome}</strong></td>
                        <td style="text-align: center;">${mov.quantidade}</td>
                        <td style="text-align: right;">${formatarMoeda(mov.valor_unitario)}</td>
                        <td style="text-align: right;"><strong>${formatarMoeda(mov.valor_total)}</strong></td>
                        <td>${pessoa || '-'}</td>
                    </tr>
                `;
            });

            htmlImpressao += `
                    </tbody>
                </table>

                <div class="resumo">
                    <div class="resumo-grid">
                        <div class="resumo-item entradas">
                            <h4><i class="fas fa-arrow-down"></i> Total de Entradas</h4>
                            <div class="valor">${formatarMoeda(totalEntradas)}</div>
                        </div>
                        <div class="resumo-item saidas">
                            <h4><i class="fas fa-arrow-up"></i> Total de Saídas</h4>
                            <div class="valor">${formatarMoeda(totalSaidas)}</div>
                        </div>
                        <div class="resumo-item saldo ${saldo >= 0 ? 'lucro' : 'prejuizo'}">
                            <h4><i class="fas fa-balance-scale"></i> Saldo (${saldo >= 0 ? 'Lucro' : 'Prejuízo'})</h4>
                            <div class="valor">${formatarMoeda(Math.abs(saldo))}</div>
                        </div>
                    </div>
                </div>
            `;
        }

        htmlImpressao += `
                <div class="footer">
                    <p><i class="fas fa-print"></i> Relatório gerado em ${formatarDataHoraBrasil(new Date().toISOString())}</p>
                    <p>Sistema PDV Profissional - Controle de Estoque</p>
                </div>
            </body>
            </html>
        `;

        // Abrir nova janela e imprimir
        const janelaImpressao = window.open('', '_blank', 'width=900,height=700');
        janelaImpressao.document.write(htmlImpressao);
        janelaImpressao.document.close();

        // Aguardar carregamento e imprimir
        setTimeout(() => {
            janelaImpressao.focus();
            janelaImpressao.print();
        }, 500);

    } catch (error) {
        console.error('Erro ao gerar relatório:', error);
        alert('Erro ao gerar relatório de impressão!');
    }
}

function formatarDataBrasil(data) {
    if (!data) return '';
    const partes = data.split('-');
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function abrirModalMovimentacao() {
    document.getElementById('formMovimentacao').reset();
    document.getElementById('movId').value = '';
    document.getElementById('tituloModalMovimentacao').textContent = 'Nova Movimentação';

    // Limpar autocompletes
    acLimpar('movProduto');
    acLimpar('movFornecedor');
    acLimpar('movCliente');

    document.getElementById('modalMovimentacao').classList.add('active');
    alterarTipoMovimentacao();

    // Reinicializar máscaras de dinheiro após abrir o modal
    setTimeout(() => inicializarMascarasDinheiro(), 100);
    // Focar no campo tipo
    setTimeout(() => { const t = document.getElementById('movTipo'); if(t) t.focus(); }, 150);
}

function alterarTipoMovimentacao() {
    const tipo = document.getElementById('movTipo').value;

    const divCliente       = document.getElementById('divCliente');
    const divFornecedor    = document.getElementById('divFornecedor');
    const divJustificativa = document.getElementById('divJustificativa');
    const lblQtd           = document.getElementById('lblMovQuantidade');

    if (tipo === 'entrada') {
        divCliente.style.display       = 'none';
        divFornecedor.style.display    = 'block';
        divJustificativa.style.display = 'none';
        document.getElementById('movJustificativa').required = false;
        if (lblQtd) lblQtd.textContent = 'Quantidade *';
    } else if (tipo === 'saida') {
        divCliente.style.display       = 'block';
        divFornecedor.style.display    = 'none';
        divJustificativa.style.display = 'none';
        document.getElementById('movJustificativa').required = false;
        if (lblQtd) lblQtd.textContent = 'Quantidade *';
    } else if (tipo === 'ajuste') {
        divCliente.style.display       = 'none';
        divFornecedor.style.display    = 'none';
        divJustificativa.style.display = 'block';
        document.getElementById('movJustificativa').required = true;
        if (lblQtd) lblQtd.textContent = 'Nova quantidade em estoque *';
    }
}

function atualizarPrecoMovimentacao() {
    const produtoId = document.getElementById('movProduto').value;
    if (!produtoId) return;

    const tipo = document.getElementById('movTipo').value;
    const produtos = window._movProdutos || [];
    const produto = produtos.find(p => String(p.id) === String(produtoId));
    if (!produto) return;

    const preco = tipo === 'entrada' ? produto.preco_custo : produto.preco_venda;
    document.getElementById('movValorUnitario').value = numero_para_dinheiro(preco);
    calcularTotalMovimentacao();
}

function calcularTotalMovimentacao() {
    const quantidade = parseFloat(document.getElementById('movQuantidade').value) || 0;
    const valorUnitario = dinheiro_para_numero(document.getElementById('movValorUnitario').value) || 0;
    // arredMoeda evita que 3 × 0,01 vire 0,030000000000000002 no campo exibido
    const total = arredMoeda(quantidade * valorUnitario, 4);

    // Formatar como moeda brasileira
    const totalFormatado = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(total);

    document.getElementById('movValorTotal').value = totalFormatado;
}

async function salvarMovimentacao(event) {
    event.preventDefault();

    // Validações antes de salvar
    const produto = document.getElementById('movProduto').value;
    if (!produto) {
        alert('Por favor, selecione um produto!');
        document.getElementById('movProduto').focus();
        return;
    }

    const quantidade = parseInt(document.getElementById('movQuantidade').value);
    if (!quantidade || quantidade <= 0) {
        alert('Por favor, informe uma quantidade válida!');
        document.getElementById('movQuantidade').focus();
        return;
    }

    const valorUnitario = dinheiro_para_numero(document.getElementById('movValorUnitario').value);
    if (!valorUnitario || valorUnitario <= 0) {
        alert('Por favor, informe um valor unitário válido!');
        document.getElementById('movValorUnitario').focus();
        return;
    }

    const tipo = document.getElementById('movTipo').value;
    const clienteId = document.getElementById('movCliente').value;
    const fornecedorId = document.getElementById('movFornecedor').value;

    // Validar estoque disponível para saída (impede estoque negativo)
    if (tipo === 'saida') {
        const produtoSel = (window._movProdutos || []).find(p => String(p.id) === String(produto));
        const estoqueDisponivel = produtoSel ? parseInt(produtoSel.estoque_atual) : 0;
        if (quantidade > estoqueDisponivel) {
            alert('Estoque insuficiente! Estoque disponível: ' + estoqueDisponivel + ' unidade(s). Não é possível realizar saída de ' + quantidade + ' unidade(s).');
            document.getElementById('movQuantidade').focus();
            return;
        }
    }

    // Validar se cliente ou fornecedor foi selecionado conforme o tipo
    if (tipo === 'saida' && !clienteId) {
        alert('Por favor, selecione um cliente para a saída!');
        document.getElementById('movClienteSearch').focus();
        return;
    }

    if (tipo === 'entrada' && !fornecedorId) {
        alert('Por favor, selecione um fornecedor para a entrada!');
        document.getElementById('movFornecedorSearch').focus();
        return;
    }

    if (tipo === 'ajuste') {
        const just = document.getElementById('movJustificativa').value.trim();
        if (!just) {
            alert('Por favor, informe a justificativa do ajuste de inventário!');
            document.getElementById('movJustificativa').focus();
            return;
        }
    }

    // Calcular valor total com arredondamento seguro (evita imprecisão float com centavos)
    const valorTotal = arredMoeda(quantidade * valorUnitario, 4);

    const movId = document.getElementById('movId').value;

    const data = {
        produto_id: parseInt(produto),
        tipo: tipo,
        quantidade: quantidade,
        valor_unitario: valorUnitario,
        valor_total: valorTotal,
        cliente_id: clienteId || null,
        fornecedor_id: fornecedorId || null,
        observacao: document.getElementById('movObservacao').value,
        justificativa: tipo === 'ajuste' ? document.getElementById('movJustificativa').value.trim() : null
    };

    try {
        let url = `${API_URL}?endpoint=movimentacoes`;
        let method = 'POST';

        if (movId) {
            url += `&id=${movId}`;
            method = 'PUT';
        }

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            alert(movId ? 'Movimentação atualizada com sucesso!' : 'Movimentação registrada com sucesso!');
            fecharModal('modalMovimentacao');
            carregarMovimentacoes();
            carregarProdutos();
            carregarDashboard();
            carregarEstoqueBaixo();
            atualizarGrafico();
        } else {
            // BUG FIX: exibir mensagem de erro da API (ex: estoque insuficiente)
            alert(result.error || 'Erro ao salvar movimentação! Verifique os dados e tente novamente.');
        }
    } catch (error) {
        console.error('Erro ao salvar movimentação:', error);
        alert('Erro ao salvar movimentação!');
    }
}

async function editarMovimentacao(id) {
    try {
        const response = await fetch(`${API_URL}?endpoint=movimentacoes&id=${id}`);
        const movimentacao = await response.json();

        if (movimentacao) {
            document.getElementById('movId').value = movimentacao.id;
            document.getElementById('tituloModalMovimentacao').textContent = 'Editar Movimentação';
            document.getElementById('movTipo').value = movimentacao.tipo;
            acSetValor('movProduto', movimentacao.produto_id, window._movProdutos || []);
            document.getElementById('movQuantidade').value = movimentacao.quantidade;
            document.getElementById('movValorUnitario').value = numero_para_dinheiro(movimentacao.valor_unitario);
            acSetValor('movCliente', movimentacao.cliente_id || '', window._movClientes || []);
            acSetValor('movFornecedor', movimentacao.fornecedor_id || '', window._movFornecedores || []);
            // Para ajuste: extrair justificativa do campo observacao salvo no banco
            if (movimentacao.tipo === 'ajuste' && movimentacao.observacao) {
                // Formato salvo: '[AJUSTE] justificativa | observacao'
                const obsRaw = movimentacao.observacao.replace(/^\[AJUSTE\]\s*/, '');
                const pipeIdx = obsRaw.indexOf(' | ');
                if (pipeIdx !== -1) {
                    document.getElementById('movJustificativa').value = obsRaw.substring(0, pipeIdx);
                    document.getElementById('movObservacao').value = obsRaw.substring(pipeIdx + 3);
                } else {
                    document.getElementById('movJustificativa').value = obsRaw;
                    document.getElementById('movObservacao').value = '';
                }
            } else {
                document.getElementById('movObservacao').value = movimentacao.observacao || '';
                document.getElementById('movJustificativa').value = '';
            }

            alterarTipoMovimentacao();
            calcularTotalMovimentacao();

            document.getElementById('modalMovimentacao').classList.add('active');

            // Reinicializar máscaras de dinheiro após preencher o modal
            setTimeout(() => inicializarMascarasDinheiro(), 100);
        }
    } catch (error) {
        console.error('Erro ao carregar movimentação:', error);
        alert('Erro ao carregar movimentação!');
    }
}

async function excluirMovimentacao(id) {
    if (!confirm('Deseja realmente excluir esta movimentação?')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}?endpoint=movimentacoes&id=${id}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            alert('Movimentação excluída com sucesso!');
            carregarMovimentacoes();
            carregarProdutos();
            carregarDashboard();
            carregarEstoqueBaixo();
            atualizarGrafico();
        } else {
            // BUG FIX: exibir mensagem de erro da API (ex: não pode excluir entrada pois estoque já vendido)
            alert(result.error || 'Erro ao excluir movimentação!');
        }
    } catch (error) {
        console.error('Erro ao excluir movimentação:', error);
        alert('Erro ao excluir movimentação!');
    }
}


async function carregarClientes() {
    try {
        const url = _mostrarInativosClientes ? `${API_URL}?endpoint=clientes&mostrar_inativos=1` : `${API_URL}?endpoint=clientes`;
        const response = await fetch(url);
        const clientes = await response.json();

        const tbody = document.getElementById('listaClientes');
        tbody.innerHTML = '';

        if (!clientes || clientes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        <i class="fas fa-users"></i>
                        <p>Nenhum cliente cadastrado</p>
                    </td>
                </tr>
            `;
        } else {
            clientes.forEach(cliente => {
                const id = cliente.id;
                const rowStyle = cliente.ativo == 0 ? 'opacity:0.5;background:#f9f9f9;' : '';
                const inativoBadge = cliente.ativo == 0 ? '<span style="background:#e74c3c;color:#fff;font-size:10px;padding:1px 6px;border-radius:10px;margin-left:6px;">INATIVO</span>' : '';
                tbody.innerHTML += `
                    <tr style="${rowStyle}">
                        <td><strong>${cliente.nome}</strong>${inativoBadge}</td>
                        <td>${cliente.cpf_cnpj || '-'}</td>
                        <td>${cliente.telefone || '-'}</td>
                        <td>${cliente.email || '-'}</td>
                        <td>${cliente.cidade || '-'}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" title="Editar cliente" onclick="editarCliente(${id})">
                                <i class="fas fa-edit"></i>
                            </button>
                            ${cliente.ativo == 0 ? `
                            <button class="btn btn-sm btn-success" onclick="toggleAtivoCliente(${id}, 1)" title="Reativar cliente">
                                <i class="fas fa-undo"></i>
                            </button>` : `
                            <button class="btn btn-sm btn-danger" title="Excluir cliente (será inativado se possuir movimentações)" onclick="excluirCliente(${id})">
                                <i class="fas fa-trash"></i>
                            </button>`}
                        </td>
                    </tr>
                `;
            });
        }

        // Guardar dados de clientes ativos no array global p/ autocomplete de movimentações
        window._movClientes = clientes.filter(c => c.ativo != 0).map(c => ({
            id: c.id,
            nome: c.nome,
            cpf_cnpj: c.cpf_cnpj || ''
        }));
    } catch (error) {
        console.error('Erro ao carregar clientes:', error);
    }
}

function filtrarClientes() {
    const busca = document.getElementById('searchCliente').value.toLowerCase().trim();
    const buscaDigitos = busca.replace(/\D/g, '');
    const linhas = document.querySelectorAll('#listaClientes tr');

    linhas.forEach(linha => {
        if (!linha.querySelector('td')) { linha.style.display = ''; return; }
        const texto = linha.textContent.toLowerCase();
        const textoDigitos = texto.replace(/\D/g, '');
        const encontrado = texto.includes(busca) ||
                           (buscaDigitos.length > 0 && textoDigitos.includes(buscaDigitos));
        linha.style.display = encontrado ? '' : 'none';
    });
}

function abrirModalCliente(id = null) {
    document.getElementById('modalClienteTitulo').textContent = id ? 'Editar Cliente' : 'Novo Cliente';

    // APENAS fazer reset se for NOVO cliente (id null)
    if (!id) {
        document.getElementById('formCliente').reset();
    }

    document.getElementById('clienteId').value = id || '';
    document.getElementById('modalCliente').classList.add('active');
}

async function editarCliente(id) {
    try {
        console.log('Editando cliente ID:', id);
        const response = await fetch(`${API_URL}?endpoint=clientes&id=${id}`);

        if (!response.ok) {
            throw new Error('Erro na resposta da API: ' + response.status);
        }

        const cliente = await response.json();
        console.log('Cliente recebido:', cliente);

        if (!cliente || !cliente.id) {
            throw new Error('Cliente não encontrado ou dados inválidos');
        }

        document.getElementById('clienteId').value = cliente.id;
        document.getElementById('clienteNome').value = cliente.nome || '';
        document.getElementById('clienteCpfCnpj').value = cliente.cpf_cnpj || '';
        document.getElementById('clienteTelefone').value = cliente.telefone || '';
        document.getElementById('clienteEmail').value = cliente.email || '';
        document.getElementById('clienteEndereco').value = cliente.endereco || '';
        document.getElementById('clienteCidade').value = cliente.cidade || '';
        document.getElementById('clienteEstado').value = cliente.estado || '';
        document.getElementById('clienteCep').value = cliente.cep || '';

        console.log('Abrindo modal cliente...');
        abrirModalCliente(id);
    } catch (error) {
        console.error('Erro ao carregar cliente:', error);
        alert('Erro ao carregar cliente: ' + error.message);
    }
}

async function salvarCliente(event) {
    event.preventDefault();

    // Validações antes de salvar
    let validacaoOK = true;

    // Validar nome (obrigatório)
    const nome = document.getElementById('clienteNome').value.trim();
    if (!nome) {
        alert('Por favor, informe o nome do cliente!');
        document.getElementById('clienteNome').focus();
        return;
    }

    // Validar CPF/CNPJ se preenchido
    const cpfCnpj = document.getElementById('clienteCpfCnpj').value.trim();
    if (cpfCnpj && !validarCpfCnpjOnBlur('clienteCpfCnpj')) {
        validacaoOK = false;
    }

    // Validar telefone se preenchido
    const telefone = document.getElementById('clienteTelefone').value.trim();
    if (telefone && !validarTelefoneOnBlur('clienteTelefone')) {
        validacaoOK = false;
    }

    // Validar email se preenchido
    const email = document.getElementById('clienteEmail').value.trim();
    if (email && !validarEmailOnBlur('clienteEmail')) {
        validacaoOK = false;
    }

    // Validar CEP se preenchido
    const cep = document.getElementById('clienteCep').value.trim();
    if (cep && !validarCepOnBlur('clienteCep')) {
        validacaoOK = false;
    }

    if (!validacaoOK) {
        alert('Por favor, corrija os erros no formulário antes de salvar!');
        return;
    }

    const id = document.getElementById('clienteId').value;
    const data = {
        id: id,
        nome: nome,
        cpf_cnpj: cpfCnpj,
        telefone: telefone,
        email: email,
        endereco: document.getElementById('clienteEndereco').value,
        cidade: document.getElementById('clienteCidade').value,
        estado: document.getElementById('clienteEstado').value,
        cep: cep
    };

    try {
        const method = id ? 'PUT' : 'POST';
        const response = await fetch(`${API_URL}?endpoint=clientes`, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            mostrarNotificacao('Cliente salvo com sucesso!', 'success');
            fecharModal('modalCliente');
            carregarClientes();
            carregarDashboard();
        } else {
            alert('Erro ao salvar cliente: ' + (result.error || 'Falha desconhecida'));
        }
    } catch (error) {
        console.error('Erro ao salvar cliente:', error);
        alert('Erro ao salvar cliente: ' + error.message);
    }
}

async function excluirCliente(id) {
    if (!confirm('Deseja realmente excluir este cliente?')) return;

    try {
        const response = await fetch(`${API_URL}?endpoint=clientes&id=${id}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            if (result.inativado) {
                mostrarNotificacao('Cliente inativado (possui histórico financeiro). Use "Mostrar Inativos" para reativá-lo.', 'warning');
            } else {
                mostrarNotificacao('Cliente excluído com sucesso!', 'success');
            }
            carregarClientes();
            carregarDashboard();
        } else {
            alert('⚠️ ' + (result.error || 'Não foi possível excluir o cliente.'));
        }
    } catch (error) {
        console.error('Erro ao excluir cliente:', error);
        alert('Erro ao excluir cliente!');
    }
}

async function toggleAtivoCliente(clienteId, novoAtivo) {
    const acao = novoAtivo ? 'reativar' : 'inativar';
    if (!confirm(`Deseja ${acao} este cliente?`)) return;
    try {
        const resp = await fetch(`${API_URL}?endpoint=toggle_ativo_cliente`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cliente_id: clienteId, ativo: novoAtivo })
        });
        const res = await resp.json();
        if (res.success) {
            mostrarNotificacao(res.message, 'success');
            carregarClientes();
        } else {
            alert('Erro: ' + (res.error || 'Falha ao alterar status do cliente.'));
        }
    } catch (e) {
        alert('Erro ao alterar status do cliente!');
    }
}

function toggleMostrarInativosClientes() {
    _mostrarInativosClientes = !_mostrarInativosClientes;
    const btn = document.getElementById('btnMostrarInativosClientes');
    if (btn) {
        btn.style.background = _mostrarInativosClientes ? '#e74c3c' : '#95a5a6';
        btn.innerHTML = _mostrarInativosClientes
            ? '<i class="fas fa-eye-slash"></i> Ocultar Inativos'
            : '<i class="fas fa-eye"></i> Mostrar Inativos';
    }
    carregarClientes();
}

// FORNECEDORES
async function carregarFornecedores() {
    try {
        const url = _mostrarInativosFornecedores ? `${API_URL}?endpoint=fornecedores&mostrar_inativos=1` : `${API_URL}?endpoint=fornecedores`;
        const response = await fetch(url);
        const fornecedores = await response.json();

        const tbody = document.getElementById('listaFornecedores');
        tbody.innerHTML = '';

        if (fornecedores.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        <i class="fas fa-truck"></i>
                        <p>Nenhum fornecedor cadastrado</p>
                    </td>
                </tr>
            `;
        } else {
            fornecedores.forEach(fornecedor => {
                const rowStyle = fornecedor.ativo == 0 ? 'opacity:0.5;background:#f9f9f9;' : '';
                const inativoBadge = fornecedor.ativo == 0 ? '<span style="background:#e74c3c;color:#fff;font-size:10px;padding:1px 6px;border-radius:10px;margin-left:6px;">INATIVO</span>' : '';
                tbody.innerHTML += `
                    <tr style="${rowStyle}">
                        <td>
                            ${fornecedor.foto ?
                                `<img src="${fornecedor.foto}" class="produto-foto" alt="${fornecedor.nome}">` :
                                `<div class="produto-foto" style="background: #ecf0f1; display: flex; align-items: center; justify-content: center;">
                                    <i class="fas fa-building" style="color: #95a5a6;"></i>
                                </div>`
                            }
                        </td>
                        <td><strong>${fornecedor.nome}</strong>${inativoBadge}</td>
                        <td>${fornecedor.cnpj || '-'}</td>
                        <td>${fornecedor.telefone || '-'}</td>
                        <td>${fornecedor.email || '-'}</td>
                        <td>${fornecedor.contato_responsavel || '-'}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" title="Editar fornecedor" onclick="editarFornecedor(${fornecedor.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                            ${fornecedor.ativo == 0 ? `
                            <button class="btn btn-sm btn-success" onclick="toggleAtivoFornecedor(${fornecedor.id}, 1)" title="Reativar fornecedor">
                                <i class="fas fa-undo"></i>
                            </button>` : `
                            <button class="btn btn-sm btn-danger" title="Excluir fornecedor (será inativado se possuir movimentações)" onclick="excluirFornecedor(${fornecedor.id})">
                                <i class="fas fa-trash"></i>
                            </button>`}
                        </td>
                    </tr>
                `;
            });
        }

        // Atualizar selects (apenas ativos)
        const ativos = fornecedores.filter(f => f.ativo != 0);
        const selectProduto = document.getElementById('produtoFornecedor');
        selectProduto.innerHTML = '<option value="">Selecione...</option>';
        ativos.forEach(f => {
            selectProduto.innerHTML += `<option value="${f.id}">${f.nome}</option>`;
        });

        // Guardar dados de fornecedores ativos no array global p/ autocomplete de movimentações
        window._movFornecedores = ativos.map(f => ({
            id: f.id,
            nome: f.nome,
            cnpj: f.cnpj || ''
        }));

        // Populate fornecedor select no modal de reposição
        const selectReposicao = document.getElementById('reposicaoFornecedor');
        if (selectReposicao) {
            selectReposicao.innerHTML = '<option value="">Selecione...</option>';
            ativos.forEach(f => {
                selectReposicao.innerHTML += `<option value="${f.id}">${f.nome}</option>`;
            });
        }
    } catch (error) {
        console.error('Erro ao carregar fornecedores:', error);
    }
}

function filtrarFornecedores() {
    const busca = document.getElementById('searchFornecedor').value.toLowerCase().trim();
    const buscaDigitos = busca.replace(/\D/g, '');
    const linhas = document.querySelectorAll('#listaFornecedores tr');

    linhas.forEach(linha => {
        if (!linha.querySelector('td')) { linha.style.display = ''; return; }
        const texto = linha.textContent.toLowerCase();
        const textoDigitos = texto.replace(/\D/g, '');
        const encontrado = texto.includes(busca) ||
                           (buscaDigitos.length > 0 && textoDigitos.includes(buscaDigitos));
        linha.style.display = encontrado ? '' : 'none';
    });
}

function abrirModalFornecedor(id = null) {
    document.getElementById('modalFornecedorTitulo').textContent = id ? 'Editar Fornecedor' : 'Novo Fornecedor';

    // APENAS fazer reset se for NOVO fornecedor (id null)
    if (!id) {
        document.getElementById('formFornecedor').reset();
    }

    document.getElementById('fornecedorId').value = id || '';
    document.getElementById('modalFornecedor').classList.add('active');
}

async function editarFornecedor(id) {
    try {
        console.log('Editando fornecedor ID:', id);
        const response = await fetch(`${API_URL}?endpoint=fornecedores&id=${id}`);

        if (!response.ok) {
            throw new Error('Erro na resposta da API: ' + response.status);
        }

        const fornecedor = await response.json();
        console.log('Fornecedor recebido:', fornecedor);

        if (!fornecedor || !fornecedor.id) {
            throw new Error('Fornecedor não encontrado ou dados inválidos');
        }

        document.getElementById('fornecedorId').value = fornecedor.id;
        document.getElementById('fornecedorNome').value = fornecedor.nome || '';
        document.getElementById('fornecedorCnpj').value = fornecedor.cnpj || '';
        document.getElementById('fornecedorTelefone').value = fornecedor.telefone || '';
        document.getElementById('fornecedorEmail').value = fornecedor.email || '';
        document.getElementById('fornecedorContato').value = fornecedor.contato_responsavel || '';
        document.getElementById('fornecedorEndereco').value = fornecedor.endereco || '';
        document.getElementById('fornecedorCidade').value = fornecedor.cidade || '';
        document.getElementById('fornecedorEstado').value = fornecedor.estado || '';
        document.getElementById('fornecedorCep').value = fornecedor.cep || '';
        document.getElementById('fornecedorFotoPath').value = fornecedor.foto || '';

        // Exibir foto se existir
        if (fornecedor.foto) {
            const preview = document.getElementById('previewFornecedorFoto');
            preview.src = fornecedor.foto;
            preview.style.display = 'block';
        } else {
            document.getElementById('previewFornecedorFoto').style.display = 'none';
        }

        console.log('Abrindo modal fornecedor...');
        abrirModalFornecedor(id);
    } catch (error) {
        console.error('Erro ao carregar fornecedor:', error);
        alert('Erro ao carregar fornecedor: ' + error.message);
    }
}

async function salvarFornecedor(event) {
    event.preventDefault();

    // Validações antes de salvar
    let validacaoOK = true;

    // Validar nome (obrigatório)
    const nome = document.getElementById('fornecedorNome').value.trim();
    if (!nome) {
        alert('Por favor, informe o nome do fornecedor!');
        document.getElementById('fornecedorNome').focus();
        return;
    }

    // Validar CNPJ se preenchido
    const cnpj = document.getElementById('fornecedorCnpj').value.trim();
    if (cnpj && !validarCnpjOnBlur('fornecedorCnpj')) {
        validacaoOK = false;
    }

    // Validar telefone se preenchido
    const telefone = document.getElementById('fornecedorTelefone').value.trim();
    if (telefone && !validarTelefoneOnBlur('fornecedorTelefone')) {
        validacaoOK = false;
    }

    // Validar email se preenchido
    const email = document.getElementById('fornecedorEmail').value.trim();
    if (email && !validarEmailOnBlur('fornecedorEmail')) {
        validacaoOK = false;
    }

    // Validar CEP se preenchido
    const cep = document.getElementById('fornecedorCep').value.trim();
    if (cep && !validarCepOnBlur('fornecedorCep')) {
        validacaoOK = false;
    }

    if (!validacaoOK) {
        alert('Por favor, corrija os erros no formulário antes de salvar!');
        return;
    }

    const id = document.getElementById('fornecedorId').value;
    let fotoPath = document.getElementById('fornecedorFotoPath').value;

    // Upload da foto se houver nova foto
    const fotoInput = document.getElementById('fornecedorFoto');
    if (fotoInput.files.length > 0) {
        const formData = new FormData();
        formData.append('foto', fotoInput.files[0]);

        try {
            const uploadResponse = await fetch('upload.php', {
                method: 'POST',
                body: formData
            });
            const uploadResult = await uploadResponse.json();

            if (uploadResult.success) {
                fotoPath = uploadResult.path;
            }
        } catch (error) {
            console.error('Erro ao fazer upload da foto:', error);
        }
    }

    const data = {
        id: id,
        nome: nome,
        cnpj: cnpj,
        telefone: telefone,
        email: email,
        contato_responsavel: document.getElementById('fornecedorContato').value,
        endereco: document.getElementById('fornecedorEndereco').value,
        cidade: document.getElementById('fornecedorCidade').value,
        estado: document.getElementById('fornecedorEstado').value,
        cep: cep,
        foto: fotoPath
    };

    try {
        const method = id ? 'PUT' : 'POST';
        const response = await fetch(`${API_URL}?endpoint=fornecedores`, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            mostrarNotificacao('Fornecedor salvo com sucesso!', 'success');
            fecharModal('modalFornecedor');
            carregarFornecedores();
        } else {
            alert('Erro ao salvar fornecedor: ' + (result.error || 'Falha desconhecida'));
        }
    } catch (error) {
        console.error('Erro ao salvar fornecedor:', error);
        alert('Erro ao salvar fornecedor: ' + error.message);
    }
}

async function excluirFornecedor(id) {
    if (!confirm('Deseja realmente excluir este fornecedor?')) return;

    try {
        const response = await fetch(`${API_URL}?endpoint=fornecedores&id=${id}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            if (result.inativado) {
                mostrarNotificacao('Fornecedor inativado (possui histórico financeiro). Use "Mostrar Inativos" para reativá-lo.', 'warning');
            } else {
                mostrarNotificacao('Fornecedor excluído com sucesso!', 'success');
            }
            carregarFornecedores();
        } else {
            alert('⚠️ ' + (result.error || 'Não foi possível excluir o fornecedor.'));
        }
    } catch (error) {
        console.error('Erro ao excluir fornecedor:', error);
        alert('Erro ao excluir fornecedor!');
    }
}

async function toggleAtivoFornecedor(fornecedorId, novoAtivo) {
    const acao = novoAtivo ? 'reativar' : 'inativar';
    if (!confirm(`Deseja ${acao} este fornecedor?`)) return;
    try {
        const resp = await fetch(`${API_URL}?endpoint=toggle_ativo_fornecedor`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fornecedor_id: fornecedorId, ativo: novoAtivo })
        });
        const res = await resp.json();
        if (res.success) {
            mostrarNotificacao(res.message, 'success');
            carregarFornecedores();
        } else {
            alert('Erro: ' + (res.error || 'Falha ao alterar status do fornecedor.'));
        }
    } catch (e) {
        alert('Erro ao alterar status do fornecedor!');
    }
}

function toggleMostrarInativosFornecedores() {
    _mostrarInativosFornecedores = !_mostrarInativosFornecedores;
    const btn = document.getElementById('btnMostrarInativosFornecedores');
    if (btn) {
        btn.style.background = _mostrarInativosFornecedores ? '#e74c3c' : '#95a5a6';
        btn.innerHTML = _mostrarInativosFornecedores
            ? '<i class="fas fa-eye-slash"></i> Ocultar Inativos'
            : '<i class="fas fa-eye"></i> Mostrar Inativos';
    }
    carregarFornecedores();
}

// ALERTAS DE ESTOQUE BAIXO
async function carregarEstoqueBaixo() {
    try {
        const response = await fetch(`${API_URL}?endpoint=estoque_baixo`);
        const produtos = await response.json();

        const container = document.getElementById('listaAlertas');
        container.innerHTML = '';

        if (produtos.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-check-circle"></i>
                    <p>Todos os produtos estão com estoque adequado!</p>
                </div>
            `;
            return;
        }

        produtos.forEach(produto => {
            const fotoHtml = produto.foto ?
                `<img src="${produto.foto}" class="alerta-foto" alt="${produto.nome}">` :
                `<div class="alerta-foto" style="background: #ecf0f1; display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-image" style="color: #95a5a6; font-size: 2rem;"></i>
                </div>`;

            container.innerHTML += `
                <div class="alerta-card" onclick="editarProdutoDoAlerta(${produto.id})" style="cursor: pointer; transition: all 0.3s;"
                     onmouseover="this.style.transform='scale(1.02)'; this.style.boxShadow='0 4px 12px rgba(0,0,0,0.15)';"
                     onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 8px rgba(0,0,0,0.1)';">
                    ${fotoHtml}
                    <div class="alerta-info">
                        <h4>${produto.nome}</h4>
                        <p><i class="fas fa-tag"></i> ${produto.categoria_nome || 'Sem categoria'}</p>
                        <p><i class="fas fa-barcode"></i> ${produto.codigo_barras || 'Sem código'}</p>
                        <div class="alerta-estoque">
                            <span class="estoque-info">Atual: ${produto.estoque_atual}</span>
                            <span class="estoque-info">Mínimo: ${produto.estoque_minimo}</span>
                        </div>
                    </div>
                    <div style="text-align: center; padding: 10px; background: #f8f9fa; border-radius: 0 0 8px 8px; margin-top: 10px;">
                        <small style="color: #666;"><i class="fas fa-hand-pointer"></i> Clique para editar</small>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        console.error('Erro ao carregar alertas:', error);
    }
}

// Função para editar produto a partir do alerta
async function editarProdutoDoAlerta(id) {
    console.log('Editando produto ID:', id);

    // Mudar para a seção de produtos
    showSection('produtos');

    // Aguardar um momento para garantir que a seção carregou
    await new Promise(resolve => setTimeout(resolve, 300));

    // Editar o produto
    await editarProduto(id);
}

// LEITOR DE CÓDIGO DE BARRAS
function abrirLeitorBarras() {
    document.getElementById('modalBarcode').classList.add('active');

    Quagga.init({
        inputStream: {
            name: "Live",
            type: "LiveStream",
            target: document.querySelector('#barcode-scanner'),
            constraints: {
                width: 640,
                height: 480,
                facingMode: "environment"
            },
        },
        decoder: {
            readers: [
                "ean_reader",      // EAN-13 (mais comum no Brasil)
                "ean_8_reader",    // EAN-8
                "upc_reader",      // UPC-A
                "upc_e_reader",    // UPC-E
                "code_128_reader", // Code 128
                "code_39_reader",  // Code 39
                "codabar_reader",  // Codabar
                "i2of5_reader"     // Interleaved 2 of 5
            ],
            multiple: false  // Melhor precisão com um código por vez
        },
        locate: true,  // Melhor detecção automática
        numOfWorkers: 4,  // Performance melhorada
        frequency: 10  // Frequência de scan (10 vezes por segundo)
    }, function(err) {
        if (err) {
            console.error(err);
            alert('Erro ao iniciar câmera. Verifique as permissões.');
            fecharLeitorBarras();
            return;
        }
        Quagga.start();
    });

    Quagga.onDetected(async function(result) {
        const codigo = result.codeResult.code;

        // Buscar produto pelo código de barras
        try {
            const response = await fetch(`${API_URL}?endpoint=produtos&codigo_barras=${codigo}`);
            const produto = await response.json();

            if (produto && produto.id) {
                fecharLeitorBarras();
                editarProduto(produto.id);
            } else {
                if (confirm(`Código ${codigo} não encontrado. Deseja cadastrar um novo produto?`)) {
                    fecharLeitorBarras();
                    abrirModalProduto();
                    document.getElementById('produtoCodigoBarras').value = codigo;
                }
            }
        } catch (error) {
            console.error('Erro ao buscar produto:', error);
        }
    });
}

function fecharLeitorBarras() {
    Quagga.stop();
    fecharModal('modalBarcode');
}

// UTILITÁRIOS
function fecharModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function formatarMoeda(valor) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(valor || 0);
}

// Converte string do banco (já em Brasília UTC-3) para Date sem dupla conversão
function parseBancoDate(data) {
    if (!data) return new Date(NaN);
    const s = String(data);
    // Se já tem indicador de fuso (Z ou +/-HH:MM) deixa o JS parsear diretamente
    if (s.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(s) || /[+-]\d{4}$/.test(s)) {
        return new Date(s);
    }
    // Formato do banco "YYYY-MM-DD HH:MM:SS" — já em Brasília (UTC-3)
    // Acrescenta -03:00 para que o JS não aplique nenhuma conversão adicional
    return new Date(s.replace(' ', 'T') + '-03:00');
}

function formatarData(data) {
    return parseBancoDate(data).toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo'
    });
}

function formatarDataHora(data) {
    return parseBancoDate(data).toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo'
    });
}

// Formatar data/hora considerando que o banco já está em horário de Brasília
function formatarDataHoraBrasil(data) {
    // O banco já salva em horário de Brasília (UTC-3)
    // parseBancoDate adiciona -03:00 para evitar dupla conversão de fuso
    const date = parseBancoDate(data);
    return date.toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// NÃO fechar modal ao clicar fora (removido para evitar fechamento acidental)
// Usuário deve usar o botão X ou Cancelar para fechar

// ============================================
// FUNÇÕES DE BACKUP E RESTORE
// ============================================

// Controlar visibilidade dos botões de backup/restore baseado no nível do admin
function controlarBotoesBackup() {
    // Obter dados do usuário
    fetch(`${API_URL}?endpoint=user_data`)
        .then(res => res.json())
        .then(data => {
            if (data.logado && data.usuario) {
                const nivelAdmin = data.usuario.nivel_admin;
                const btnBackup = document.querySelector('[onclick="fazerBackup()"]');
                const btnRestore = document.querySelector('[onclick="abrirModalRestore()"]');

                if (btnBackup && btnRestore) {
                    // Admin Master: pode backup E restore
                    if (nivelAdmin === 'master') {
                        btnBackup.style.display = '';
                        btnRestore.style.display = '';
                    }
                    // Admin Gerente: pode backup mas NÃO pode restore
                    else if (nivelAdmin === 'gerente') {
                        btnBackup.style.display = '';
                        btnRestore.style.display = 'none';
                    }
                    // Outros: sem acesso
                    else {
                        btnBackup.style.display = 'none';
                        btnRestore.style.display = 'none';
                    }
                }
            }
        })
        .catch(err => console.error('Erro ao controlar botões:', err));
}

function fazerBackup() {
    if (!confirm('Deseja fazer o backup completo do banco de dados?\n\nO arquivo será baixado com a data e hora atual.')) {
        return;
    }

    // Criar link para download
    const link = document.createElement('a');
    link.href = `${API_URL}?endpoint=backup`;
    // Usar horário de Brasília para nome do arquivo
    const agora = new Date();
    const dataHoraBrasilia = agora.toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    }).replace(/\//g, '-').replace(/,/g, '').replace(/:/g, '-').replace(/ /g, '_');
    link.download = `backup-estoque-${dataHoraBrasilia}.db`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Registrar que foi feito backup hoje
    const hoje = new Date();
    const dia = hoje.getDate();

    if (dia === 25) {
        // Se fez backup no dia 25, registrar para não mostrar alerta novamente este mês
        const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
        localStorage.setItem('ultimoBackupMensal', mesAno);
    }

    mostrarNotificacao('Backup baixado com sucesso!', 'success');
}

function abrirModalRestore() {
    document.getElementById('modalRestore').classList.add('active');
    document.getElementById('formRestore').reset();
}

async function restaurarBackup(event) {
    event.preventDefault();

    const arquivoInput = document.getElementById('arquivoBackup');
    const arquivo = arquivoInput.files[0];

    if (!arquivo) {
        alert('Por favor, selecione um arquivo de backup.');
        return;
    }

    if (!arquivo.name.endsWith('.sql')) {
        alert('Formato inválido! Por favor, selecione um arquivo .sql gerado pelo sistema de backup');
        return;
    }

    if (!confirm('⚠️ ATENÇÃO!\n\nEsta ação irá SUBSTITUIR TODOS os dados atuais do sistema.\n\nUm backup de segurança será criado automaticamente antes da restauração.\n\nDeseja continuar?')) {
        return;
    }

    const formData = new FormData();
    formData.append('backup', arquivo);

    try {
        const response = await fetch(`${API_URL}?endpoint=restore`, {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (response.ok && result.success) {
            alert('✅ ' + result.message);
            fecharModal('modalRestore');

            // Fazer logout e redirecionar para login
            setTimeout(() => {
                window.location.href = 'logout.php';
            }, 1500);
        } else {
            throw new Error(result.error || 'Erro ao restaurar backup');
        }
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao restaurar backup:\n' + error.message);
    }
}

// ============================================
// ALERTA MENSAL DE BACKUP - DIA 25
// ============================================

function verificarAlertaBackupMensal() {
    const hoje = new Date();
    const dia = hoje.getDate();
    const mesAno = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
    const ultimoBackupMensal = localStorage.getItem('ultimoBackupMensal');

    // Verificar se é dia 25 e se ainda não foi feito backup este mês
    if (dia === 25 && ultimoBackupMensal !== mesAno) {
        // Aguardar 3 segundos após o login para mostrar o alerta
        setTimeout(() => {
            const resposta = confirm(
                '📅 LEMBRETE DE BACKUP MENSAL\n\n' +
                'Hoje é dia 25! Está na hora de fazer o backup mensal do sistema.\n\n' +
                'Deseja fazer o backup agora?\n\n' +
                '✅ SIM - Fará o backup e esta mensagem não aparecerá novamente este mês\n' +
                '❌ NÃO - A mensagem aparecerá novamente amanhã'
            );

            if (resposta) {
                // Se clicou em SIM, fazer o backup
                fazerBackup();
            }
        }, 3000);
    }
}

// Executar verificação quando a página carregar
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', verificarAlertaBackupMensal);
} else {
    verificarAlertaBackupMensal();
}

// =============================================
// GRÁFICO DE HISTÓRICO DE PREÇOS DO PRODUTO
// =============================================
let chartPrecos = null;
let chartVendas = null;
let _periodoPrecos = 'dia'; // padrão inicial: por dia

function alternarPeriodoPrecos(periodo) {
    _periodoPrecos = periodo;
    // Atualiza visual dos botões
    const btnDia = document.getElementById('btnPeriodoDia');
    const btnMes = document.getElementById('btnPeriodoMes');
    if (btnDia && btnMes) {
        if (periodo === 'dia') {
            btnDia.style.background = '#8e44ad'; btnDia.style.color = '#fff'; btnDia.style.fontWeight = '700';
            btnMes.style.background = '#fff'; btnMes.style.color = '#8e44ad'; btnMes.style.fontWeight = '600';
        } else {
            btnMes.style.background = '#8e44ad'; btnMes.style.color = '#fff'; btnMes.style.fontWeight = '700';
            btnDia.style.background = '#fff'; btnDia.style.color = '#8e44ad'; btnDia.style.fontWeight = '600';
        }
    }
    // Recarrega o gráfico com o período selecionado
    const modal = document.getElementById('modalGrafico');
    const produtoId = modal && modal.dataset.produtoId;
    if (produtoId) carregarGraficoPrecos(produtoId);
}

async function verGraficoPrecos(produtoId, nomeProduto) {
    document.getElementById('modalGraficoTitulo').textContent = '📊 ' + nomeProduto;
    document.getElementById('modalGrafico').classList.add('active');
    // Guarda id para aba de compras e reseta filtros
    document.getElementById('modalGrafico').dataset.produtoId = produtoId;
    const selAno = document.getElementById('filtroComprasAno');
    const selMes = document.getElementById('filtroComprasMes');
    if (selAno) selAno.innerHTML = '<option value="">Todos os anos</option>';
    if (selMes) selMes.value = '';
    carregarHistoricoCompras(produtoId, '', '');
    // Reset período para 'dia' ao abrir
    _periodoPrecos = 'dia';
    alternarPeriodoPrecos('dia');
    carregarGraficoPrecos(produtoId);
}

async function carregarGraficoPrecos(produtoId) {
    document.getElementById('graficoLoading').style.display = 'flex';
    document.getElementById('graficoConteudo').style.display = 'none';

    try {
        const response = await fetch(`${API_URL}?endpoint=historico_precos&produto_id=${produtoId}&periodo=${_periodoPrecos}`);
        const data = await response.json();

        if (data.error) {
            throw new Error('API: ' + data.error);
        }
        if (!data.historico || !data.vendas) {
            throw new Error('Resposta inválida da API');
        }

        document.getElementById('graficoLoading').style.display = 'none';
        document.getElementById('graficoConteudo').style.display = 'block';

        const mesesNomes = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

        // ---- GRÁFICO DE PREÇOS ----
        const labelsPrecos = data.historico.map(h => {
            if (data.periodo === 'dia' && h.data_dia) {
                // Formata DD/MM/AA para modo dia
                const [yy, mm, dd] = h.data_dia.split('-');
                return dd + '/' + mm + '/' + String(yy).substring(2);
            }
            return mesesNomes[parseInt(h.mes)-1] + '/' + String(h.ano).substring(2);
        });
        const custos = data.historico.map(h => parseFloat(h.preco_custo));
        const vendas = data.historico.map(h => parseFloat(h.preco_venda));

        if (chartPrecos) chartPrecos.destroy();
        const ctxP = document.getElementById('chartPrecos').getContext('2d');

        if (data.historico.length === 0) {
            document.getElementById('semDadosPrecos').style.display = 'block';
            document.getElementById('chartPrecos').style.display = 'none';
        } else {
            document.getElementById('semDadosPrecos').style.display = 'none';
            document.getElementById('chartPrecos').style.display = 'block';
            // Calcular min/max para garantir que ambas as linhas fiquem visiveis no grafico
            const todosValores = [...custos, ...vendas].filter(v => v != null && !isNaN(v) && v > 0);
            const minVal = todosValores.length > 0 ? Math.min(...todosValores) : 0;
            const maxVal = todosValores.length > 0 ? Math.max(...todosValores) : 10;
            const margem = Math.max((maxVal - minVal) * 0.20, 0.15);

            chartPrecos = new Chart(ctxP, {
                type: 'line',
                data: {
                    labels: labelsPrecos,
                    datasets: [
                        {
                            label: 'Preco de Custo (R$)',
                            data: custos,
                            borderColor: '#e74c3c',
                            backgroundColor: 'rgba(231,76,60,0.12)',
                            tension: 0.3,
                            pointRadius: 7,
                            pointHoverRadius: 9,
                            pointBackgroundColor: '#e74c3c',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                            pointStyle: 'circle',
                            fill: true,
                            order: 2,
                            datalabels: {
                                align: 'end',
                                anchor: 'end',
                                offset: 4,
                                color: '#c0392b',
                                backgroundColor: 'rgba(255,255,255,0.85)',
                                borderColor: '#e74c3c',
                                borderWidth: 1,
                                borderRadius: 4,
                                font: { size: 11, weight: 'bold' },
                                formatter: v => v != null ? 'R$ ' + parseFloat(v).toFixed(2).replace('.',',') : ''
                            }
                        },
                        {
                            label: 'Preco de Venda (R$)',
                            data: vendas,
                            borderColor: '#27ae60',
                            backgroundColor: 'rgba(39,174,96,0.12)',
                            tension: 0.3,
                            pointRadius: 10,
                            pointHoverRadius: 12,
                            pointBackgroundColor: '#27ae60',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                            pointStyle: 'rectRot',
                            fill: true,
                            order: 1,
                            datalabels: {
                                align: 'start',
                                anchor: 'start',
                                offset: 4,
                                color: '#1e8449',
                                backgroundColor: 'rgba(255,255,255,0.85)',
                                borderColor: '#27ae60',
                                borderWidth: 1,
                                borderRadius: 4,
                                font: { size: 11, weight: 'bold' },
                                formatter: v => v != null ? 'R$ ' + parseFloat(v).toFixed(2).replace('.',',') : ''
                            }
                        }
                    ]
                },
                plugins: [ChartDataLabels],
                options: {
                    responsive: true,
                    plugins: {
                        legend: { position: 'top' },
                        tooltip: {
                            callbacks: {
                                label: ctx => {
                                    const icone = ctx.datasetIndex === 0 ? 'Custo' : 'Venda';
                                    return ' ' + icone + ': R$ ' + ctx.parsed.y.toFixed(2).replace('.',',');
                                }
                            }
                        },
                        datalabels: {
                            display: true
                        }
                    },
                    scales: {
                        y: {
                            min: Math.max(0, parseFloat((minVal - margem).toFixed(2))),
                            max: parseFloat((maxVal + margem).toFixed(2)),
                            ticks: {
                                callback: v => 'R$ ' + v.toFixed(2).replace('.',',')
                            }
                        }
                    }
                }
            });
        }

        // ---- GRÁFICO DE VENDAS ----
        const labelsVendas = (data.vendas || []).map(v => mesesNomes[parseInt(v.mes)-1] + '/' + String(v.ano).substring(2));
        const qtdVendida = (data.vendas || []).map(v => parseInt(v.qtd_vendida));

        // Perspectiva de venda (média móvel dos últimos 3 meses projetada para próximos 3)
        let perspLables = [...labelsVendas];
        let perspData = qtdVendida.map(() => null);
        if (qtdVendida.length >= 1) {
            const ultimos = qtdVendida.slice(-3);
            const media = Math.round(ultimos.reduce((a,b) => a+b, 0) / ultimos.length);
            const hoje = new Date();
            for (let i = 1; i <= 3; i++) {
                const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1);
                perspLables.push(mesesNomes[d.getMonth()] + '/' + String(d.getFullYear()).substring(2));
                perspData.push(media);
            }
        }

        // Conectar linha de perspectiva a partir do último ponto real
        let perspDataConectada = perspData.map((v, i) => i === qtdVendida.length - 1 ? qtdVendida[qtdVendida.length - 1] : v);

        if (chartVendas) chartVendas.destroy();
        const ctxV = document.getElementById('chartVendas').getContext('2d');

        if (data.vendas && data.vendas.length === 0) {
            document.getElementById('semDadosVendas').style.display = 'block';
            document.getElementById('chartVendas').style.display = 'none';
        } else {
            document.getElementById('semDadosVendas').style.display = 'none';
            document.getElementById('semDadosVendas').style.display = 'none';
            document.getElementById('chartVendas').style.display = 'block';
            chartVendas = new Chart(ctxV, {
                type: 'bar',
                data: {
                    labels: perspLables,
                    datasets: [
                        {
                            label: 'Qtd Vendida',
                            data: qtdVendida.concat(perspData.slice(qtdVendida.length)),
                            backgroundColor: 'rgba(52,152,219,0.7)',
                            borderColor: '#2980b9',
                            borderWidth: 1
                        },
                        {
                            label: 'Perspectiva (média)',
                            data: perspDataConectada,
                            backgroundColor: 'rgba(243,156,18,0.3)',
                            borderColor: '#f39c12',
                            borderWidth: 2,
                            type: 'line',
                            borderDash: [6,4],
                            pointRadius: 5,
                            fill: false,
                            spanGaps: false
                        }
                    ]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { position: 'top' },
                        tooltip: {
                            callbacks: {
                                label: ctx => ctx.dataset.label + ': ' + (ctx.parsed.y !== null ? ctx.parsed.y + ' un.' : '-')
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            suggestedMax: Math.max(...qtdVendida) + 2,
                            ticks: {
                                stepSize: 1,
                                callback: v => Number.isInteger(v) ? v + ' un.' : ''
                            }
                        }
                    }
                }
            });
        }

    } catch (error) {
        document.getElementById('graficoLoading').style.display = 'none';
        document.getElementById('graficoConteudo').style.display = 'block';
        console.error('Erro ao carregar histórico:', error);
        // Não exibe alert — mostra mensagem inline no loading
        document.getElementById('graficoLoading').innerHTML = '<div style="color:#e74c3c;text-align:center;padding:20px;"><i class="fas fa-exclamation-triangle" style="font-size:2rem;margin-bottom:8px;display:block;"></i><b>Erro ao carregar dados do gráfico.</b><br><small>' + error.message + '</small></div>';
        document.getElementById('graficoLoading').style.display = 'flex';
        document.getElementById('graficoConteudo').style.display = 'none';
    }
}

function fecharModalGrafico() {
    document.getElementById('modalGrafico').classList.remove('active');
    if (chartPrecos) { chartPrecos.destroy(); chartPrecos = null; }
    if (chartVendas) { chartVendas.destroy(); chartVendas = null; }
}

// =============================================
// REPOSIÇÃO DE ESTOQUE
// =============================================
function abrirModalReposicao(produtoId, nomeProduto, precoCustoAtual, precoVendaAtual) {
    document.getElementById('reposicaoProdutoId').value = produtoId;
    document.getElementById('reposicaoProdutoNome').textContent = nomeProduto;
    document.getElementById('reposicaoPrecoCustoAtual').textContent = formatarMoeda(precoCustoAtual);
    document.getElementById('reposicaoPrecoCusto').value = precoCustoAtual.toFixed(2).replace('.', ',');
    document.getElementById('reposicaoPrecoVenda').value = precoVendaAtual.toFixed(2).replace('.', ',');
    document.getElementById('reposicaoQuantidade').value = '';
    document.getElementById('reposicaoObservacao').value = '';
    document.getElementById('modalReposicao').classList.add('active');
}

function fecharModalReposicao() {
    document.getElementById('modalReposicao').classList.remove('active');
}

async function salvarReposicao(event) {
    event.preventDefault();

    const produtoId  = document.getElementById('reposicaoProdutoId').value;
    const quantidade = parseInt(document.getElementById('reposicaoQuantidade').value);
    const precoCusto = parseMoeda(document.getElementById('reposicaoPrecoCusto').value);
    const precoVenda = parseMoeda(document.getElementById('reposicaoPrecoVenda').value);
    const fornecedorId = document.getElementById('reposicaoFornecedor').value;
    const observacao = document.getElementById('reposicaoObservacao').value;

    if (!quantidade || quantidade <= 0) {
        alert('Informe uma quantidade válida!');
        return;
    }
    if (!precoCusto || precoCusto <= 0) {
        alert('Informe o preço de custo!');
        return;
    }

    const btnSalvar = document.getElementById('btnSalvarReposicao');
    btnSalvar.disabled = true;
    btnSalvar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

    try {
        const response = await fetch(API_URL + '?endpoint=repor_estoque', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ produto_id: produtoId, quantidade, preco_custo: precoCusto, preco_venda: precoVenda, fornecedor_id: fornecedorId || null, observacao })
        });

        // Se não for resposta 2xx, tenta ler texto para depuração
        if (!response.ok) {
            if (response.status === 401) {
                alert('Sessão expirada. Faça login novamente.');
                window.location.href = 'login.php';
                return;
            }
            const txt = await response.text();
            let errMsg = 'Falha ao repor estoque (HTTP ' + response.status + ')';
            try { const j = JSON.parse(txt); errMsg = j.error || errMsg; } catch(x) {}
            alert('Erro: ' + errMsg);
            return;
        }

        const txt = await response.text();
        let data;
        try {
            data = JSON.parse(txt);
        } catch(parseErr) {
            console.error('Resposta inválida do servidor:', txt);
            alert('Erro: Resposta inesperada do servidor. Verifique os logs.');
            return;
        }

        if (data.success) {
            fecharModalReposicao();
            carregarProdutos();
            carregarDashboard();      // atualiza cards e badge na hora
            carregarEstoqueBaixo();   // remove produto dos alertas na hora
            mostrarNotificacao('Estoque reposto com sucesso! ✅', 'success');
        } else {
            alert('Erro: ' + (data.error || 'Falha ao repor estoque'));
        }
    } catch (e) {
        console.error('Erro ao repor estoque:', e);
        // Tenta mostrar a resposta real do servidor para depuração
        let detalhe = e && e.message ? e.message : String(e);
        alert('Erro ao salvar reposição: ' + detalhe + '\n\nVerifique o console do navegador (F12) para mais detalhes.');
    } finally {
        btnSalvar.disabled = false;
        btnSalvar.innerHTML = '<i class="fas fa-check"></i> Confirmar Reposição';
    }
}

function parseMoeda(valor) {
    if (!valor) return 0;
    return parseFloat(valor.toString().replace(/\./g, '').replace(',', '.')) || 0;
}

// Instância global do gráfico mensal de compras
let chartComprasMensal = null;

async function carregarHistoricoCompras(produtoId, ano = '', mes = '') {
    const tbody = document.getElementById('tbodyHistoricoCompras');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#888;"><i class="fas fa-spinner fa-spin"></i> Carregando...</td></tr>';

    const mesesPT = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

    try {
        let url = `${API_URL}?endpoint=historico_compras&produto_id=${produtoId}`;
        if (ano) url += `&ano=${ano}`;
        if (mes) url += `&mes=${mes}`;

        const response = await fetch(url);
        if (!response.ok) {
            if (response.status === 401) { window.location.href = 'login.php'; return; }
            throw new Error('HTTP ' + response.status);
        }
        const data = await response.json();

        // Preenche o select de anos
        const selectAno = document.getElementById('filtroComprasAno');
        if (selectAno && data.anos) {
            const anoAtual = selectAno.value;
            selectAno.innerHTML = '<option value="">Todos os anos</option>';
            data.anos.forEach(a => {
                selectAno.innerHTML += `<option value="${a}" ${a == anoAtual ? 'selected' : ''}>${a}</option>`;
            });
        }

        // Renderiza gráfico mensal
        renderizarGraficoComprasMensal(data.mensal || [], mesesPT);
        // Salva dados mensais para o gráfico de meta
        document._historicoMensal = data.mensal || [];
        renderizarGraficoMetaCusto(data.mensal || [], mesesPT);

        if (!data.compras || data.compras.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#aaa;padding:20px;"><i class="fas fa-inbox"></i><br>Nenhuma compra registrada para este filtro.</td></tr>';
            return;
        }

        let lastLabel = '';
        let rows = '';
        data.compras.forEach(c => {
            let label = '';
            if (c.data_compra) {
                const d = parseBancoDate(c.data_compra);
                if (!isNaN(d)) label = mesesPT[d.getMonth()] + ' de ' + d.getFullYear();
            }
            if (label && label !== lastLabel) {
                rows += `<tr><td colspan="5" style="background:#f3e8ff;color:#7c3aed;font-weight:bold;font-size:13px;padding:8px 12px;border-top:2px solid #d8b4fe;letter-spacing:0.5px;">
                    <i class="fas fa-calendar-alt" style="margin-right:6px;"></i>${label}
                </td></tr>`;
                lastLabel = label;
            }
            const variacao = c.preco_custo_anterior && parseFloat(c.preco_custo_anterior) > 0 && c.preco_custo_anterior != c.preco_custo
                ? (parseFloat(c.preco_custo) > parseFloat(c.preco_custo_anterior)
                    ? `<span style="color:#e74c3c;font-size:11px;">▲ +${formatarMoeda(c.preco_custo - c.preco_custo_anterior)}</span>`
                    : `<span style="color:#27ae60;font-size:11px;">▼ -${formatarMoeda(c.preco_custo_anterior - c.preco_custo)}</span>`)
                : '<span style="color:#aaa;font-size:11px;">= sem alteração</span>';
            rows += `<tr>
                <td>${formatarDataBR(c.data_compra)}</td>
                <td style="text-align:center;font-weight:bold;">${c.quantidade} un.</td>
                <td>${formatarMoeda(c.preco_custo)} ${variacao}</td>
                <td>${c.fornecedor_nome || '-'}</td>
                <td style="font-size:11px;color:#888;">${c.observacao || '-'}</td>
            </tr>`;
        });
        tbody.innerHTML = rows;

        // Guarda dados para exportação
        document._historicoComprasData = data.compras;
        document._historicoComprasProdutoId = produtoId;

    } catch(e) {
        console.error('Erro ao carregar histórico:', e);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#e74c3c;padding:20px;"><i class="fas fa-exclamation-triangle"></i> Erro ao carregar dados. Tente novamente.</td></tr>`;
    }
}

function renderizarGraficoComprasMensal(mensal, mesesPT) {
    const canvas = document.getElementById('chartComprasMensal');
    const container = document.getElementById('graficoComprasMensalContainer');
    if (!canvas || !container) return;

    if (!mensal || mensal.length === 0) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'block';

    const labels = mensal.map(m => {
        const [ano, mesNum] = m.mes_ano.split('-');
        return mesesPT[parseInt(mesNum) - 1].substring(0, 3) + '/' + ano.substring(2);
    });
    const precos = mensal.map(m => parseFloat(parseFloat(m.preco_medio).toFixed(2)));
    const precosMax = mensal.map(m => parseFloat(parseFloat(m.preco_max || m.preco_medio).toFixed(2)));
    const precosMin = mensal.map(m => parseFloat(parseFloat(m.preco_min || m.preco_medio).toFixed(2)));
    const qtds = mensal.map(m => parseInt(m.qtd_total));

    // Identificar pico MÁXIMO e MÍNIMO (baseado no maior preco_max e menor preco_min por mês)
    const maxPreco = Math.max(...precosMax);
    const minPreco = Math.min(...precosMin);
    const idxMax = precosMax.indexOf(maxPreco);
    const idxMin = precosMin.indexOf(minPreco);

    // Cores dos pontos: vermelho no pico alto, verde no pico baixo, laranja nos demais
    const pontoCores = precos.map((v, i) => {
        if (i === idxMax) return '#e74c3c';
        if (i === idxMin) return '#27ae60';
        return '#e67e22';
    });
    const pontoTamanhos = precos.map((v, i) => (i === idxMax || i === idxMin) ? 10 : 5);

    if (chartComprasMensal) {
        chartComprasMensal.destroy();
        chartComprasMensal = null;
    }

    chartComprasMensal = new Chart(canvas, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Preço Médio de Custo (R$)',
                    data: precos,
                    borderColor: '#e67e22',
                    backgroundColor: 'rgba(230,126,34,0.08)',
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: pontoCores,
                    pointBorderColor: pontoCores,
                    pointRadius: pontoTamanhos,
                    pointHoverRadius: 10,
                    yAxisID: 'yPreco'
                },
                {
                    label: 'Preço Máximo (R$)',
                    data: precosMax,
                    borderColor: 'rgba(231,76,60,0.5)',
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.3,
                    borderDash: [3,3],
                    pointBackgroundColor: 'rgba(231,76,60,0.5)',
                    pointRadius: 3,
                    yAxisID: 'yPreco'
                },
                {
                    label: 'Qtd. Comprada',
                    data: qtds,
                    borderColor: '#3498db',
                    backgroundColor: 'rgba(52,152,219,0.08)',
                    fill: false,
                    tension: 0.3,
                    borderDash: [5,3],
                    pointBackgroundColor: '#3498db',
                    pointRadius: 4,
                    yAxisID: 'yQtd'
                }
            ]
        },
        options: {
            responsive: true,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'top' },
                title: {
                    display: true,
                    text: '📈 Evolução Mensal — 🔴 Pico ALTO (caro) | 🟢 Pico BAIXO (barato) — avalie trocar fornecedor no mês caro',
                    font: { size: 12 },
                    color: '#555'
                },
                tooltip: {
                    callbacks: {
                        label: ctx => {
                            if (ctx.datasetIndex === 0) {
                                const v = parseFloat(ctx.raw).toFixed(2).replace('.',',');
                                const isMax = ctx.dataIndex === idxMax;
                                const isMin = ctx.dataIndex === idxMin;
                                let tag = isMax ? ' 🔴 PICO ALTO — considere trocar fornecedor!' : (isMin ? ' 🟢 PICO BAIXO — melhor preço!' : '');
                                const vMax = parseFloat(precosMax[ctx.dataIndex]).toFixed(2).replace('.',',');
                                const vMin = parseFloat(precosMin[ctx.dataIndex]).toFixed(2).replace('.',',');
                                const extraInfo = precosMax[ctx.dataIndex] !== precos[ctx.dataIndex]
                                    ? ` (máx: R$ ${vMax} / mín: R$ ${vMin})` : '';
                                return ` Preço médio: R$ ${v}${extraInfo}${tag}`;
                            }
                            return ` Qtd comprada: ${ctx.raw} un.`;
                        }
                    }
                }
            },
            scales: {
                yPreco: {
                    type: 'linear',
                    position: 'left',
                    title: { display: true, text: 'Preço (R$)', color: '#e67e22' },
                    suggestedMin: Math.max(0, Math.min(...precosMin) * 0.97),
                    suggestedMax: Math.max(...precosMax) * 1.03,
                    ticks: {
                        color: '#e67e22',
                        callback: v => 'R$ ' + parseFloat(v).toFixed(2).replace('.',',')
                    }
                },
                yQtd: {
                    type: 'linear',
                    position: 'right',
                    title: { display: true, text: 'Qtd', color: '#3498db' },
                    ticks: { color: '#3498db' },
                    grid: { drawOnChartArea: false }
                }
            }
        }
    });
}


// =============================================
// GRÁFICO: CUSTO REAL VS META DE CUSTO
// =============================================
let chartMetaCusto = null;

function renderizarGraficoMetaCusto(mensal, mesesPT) {
    const canvas  = document.getElementById('chartMetaCusto');
    const container = document.getElementById('graficoMetaCustoContainer');
    if (!canvas || !container) return;

    if (!mensal || mensal.length === 0) {
        container.style.display = 'none';
        return;
    }
    container.style.display = 'block';

    const meta = parseFloat(document.getElementById('inputMetaCusto')?.value) || null;

    const labels  = mensal.map(m => {
        const [ano, mesNum] = m.mes_ano.split('-');
        return (mesesPT[parseInt(mesNum)-1]||'').substring(0,3) + '/' + ano.substring(2);
    });
    const custos  = mensal.map(m => parseFloat(parseFloat(m.preco_medio).toFixed(2)));

    // Diferença em relação à meta (ou ao valor médio geral se sem meta)
    const baseMeta = meta !== null ? meta : (custos.reduce((a,b)=>a+b,0)/custos.length);

    const diferencas = custos.map(c => parseFloat((c - baseMeta).toFixed(2)));
    const cores = diferencas.map(d => d > 0 ? 'rgba(229,62,62,0.85)' : 'rgba(56,161,105,0.85)');
    const coresBorda = diferencas.map(d => d > 0 ? '#c53030' : '#276749');

    if (chartMetaCusto) { chartMetaCusto.destroy(); chartMetaCusto = null; }

    chartMetaCusto = new Chart(canvas, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: meta !== null ? 'Diferença vs Meta (R$)' : 'Diferença vs Média (R$)',
                    data: diferencas,
                    backgroundColor: cores,
                    borderColor: coresBorda,
                    borderWidth: 1.5,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'top' },
                title: {
                    display: true,
                    text: meta !== null
                        ? '📊 Custo Real vs Meta de R$ ' + baseMeta.toFixed(2).replace('.',',') + ' — barras acima = gastou demais | abaixo = economizou'
                        : '📊 Custo Real vs Média dos meses — defina uma meta acima para comparar',
                    font: { size: 11 },
                    color: '#555'
                },
                tooltip: {
                    callbacks: {
                        label: function(ctx) {
                            var v = ctx.raw;
                            var sinal = v >= 0 ? '+' : '';
                            var prefixo = v > 0 ? '🔴 Acima: ' : '🟢 Economia: ';
                            return prefixo + sinal + 'R$ ' + v.toFixed(2).replace('.',',');
                        },
                        afterLabel: function(ctx) {
                            var idx = ctx.dataIndex;
                            return 'Custo real: R$ ' + custos[idx].toFixed(2).replace('.',',') +
                                   ' | Meta: R$ ' + baseMeta.toFixed(2).replace('.',',');
                        }
                    }
                },
                annotation: {}
            },
            scales: {
                y: {
                    beginAtZero: false,
                    title: { display: true, text: 'Diferença (R$)' },
                    ticks: {
                        callback: function(v) {
                            return (v >= 0 ? '+' : '') + 'R$ ' + parseFloat(v).toFixed(2).replace('.',',');
                        }
                    },
                    grid: {
                        color: function(ctx) {
                            return ctx.tick && ctx.tick.value === 0 ? '#2b6cb0' : 'rgba(0,0,0,0.05)';
                        },
                        lineWidth: function(ctx) {
                            return ctx.tick && ctx.tick.value === 0 ? 2 : 1;
                        }
                    }
                }
            }
        }
    });
}

function aplicarMetaCusto() {
    // Re-renderiza com a nova meta usando os dados já carregados
    const dados = document._historicoMensal;
    if (!dados || dados.length === 0) {
        mostrarNotificacao('Carregue o histórico de um produto primeiro!', 'warning');
        return;
    }
    const mesesPT = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    renderizarGraficoMetaCusto(dados, mesesPT);
    mostrarNotificacao('Meta atualizada no gráfico! ✅', 'success');
}
// =============================================

function exportarHistoricoComprasCSV() {
    const dados = document._historicoComprasData;
    if (!dados || dados.length === 0) { alert('Nenhum dado para exportar.'); return; }
    const mesesPT = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    let csv = 'Data;Quantidade;Preco Custo;Preco Anterior;Fornecedor;Observacao\n';
    dados.forEach(c => {
        csv += `"${c.data_compra}";"${c.quantidade}";"${parseFloat(c.preco_custo).toFixed(2).replace('.',',')}";"${parseFloat(c.preco_custo_anterior||0).toFixed(2).replace('.',',')}";` +
               `"${(c.fornecedor_nome||'').replace(/"/g,'""')}";"${(c.observacao||'').replace(/"/g,'""')}"\n`;
    });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'historico_compras.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importarHistoricoComprasCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    const produtoId = document._historicoComprasProdutoId;
    if (!produtoId) { alert('Erro: produto não identificado.'); return; }

    const reader = new FileReader();
    reader.onload = async e => {
        const text = e.target.result.replace(/^\uFEFF/, '');
        const linhas = text.split('\n').slice(1).filter(l => l.trim());
        const registros = linhas.map(l => {
            const cols = l.split(';').map(c => c.replace(/^"|"$/g,'').trim());
            return { data_compra: cols[0], quantidade: cols[1], preco_custo: cols[2], preco_custo_anterior: cols[3], observacao: cols[5] };
        }).filter(r => r.data_compra && r.preco_custo);

        if (registros.length === 0) { alert('Nenhum registro válido no arquivo.'); return; }

        try {
            const resp = await fetch(`${API_URL}?endpoint=historico_compras&acao=importar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ produto_id: produtoId, linhas: registros })
            });
            const data = await resp.json();
            if (data.success) {
                mostrarNotificacao(`${data.importados} registros importados com sucesso! ✅`, 'success');
                // Recarrega com filtros atuais
                const ano = document.getElementById('filtroComprasAno')?.value || '';
                const mes = document.getElementById('filtroComprasMes')?.value || '';
                carregarHistoricoCompras(produtoId, ano, mes);
            } else {
                alert('Erro ao importar: ' + (data.error || 'Falha desconhecida'));
            }
        } catch(err) {
            console.error(err);
            alert('Erro de conexão ao importar.');
        }
    };
    reader.readAsText(file, 'UTF-8');
    event.target.value = ''; // reset para permitir reimportar mesmo arquivo
}

function formatarDataBR(dataStr) {
    if (!dataStr) return '-';
    const d = parseBancoDate(dataStr);
    if (isNaN(d)) return dataStr;
    return d.toLocaleDateString('pt-BR', {timeZone: 'America/Sao_Paulo'}) + ' ' + d.toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit', timeZone: 'America/Sao_Paulo'});
}

function aplicarFiltroCompras() {
    const produtoId = document.getElementById('modalGrafico')?.dataset?.produtoId;
    if (!produtoId) return;
    const ano = document.getElementById('filtroComprasAno')?.value || '';
    const mes = document.getElementById('filtroComprasMes')?.value || '';
    carregarHistoricoCompras(parseInt(produtoId), ano, mes);
}

function mudarAbaGrafico(aba) {
    const painelGrafico = document.getElementById('painelGrafico');
    const painelCompras = document.getElementById('painelCompras');
    const btnGrafico    = document.getElementById('abaGrafico');
    const btnCompras    = document.getElementById('abaCompras');
    if (aba === 'grafico') {
        painelGrafico.style.display = 'block';
        painelCompras.style.display = 'none';
        btnGrafico.style.color = '#8e44ad';
        btnGrafico.style.borderBottomColor = '#8e44ad';
        btnCompras.style.color = '#888';
        btnCompras.style.borderBottomColor = 'transparent';
    } else {
        painelGrafico.style.display = 'none';
        painelCompras.style.display = 'block';
        btnGrafico.style.color = '#888';
        btnGrafico.style.borderBottomColor = 'transparent';
        btnCompras.style.color = '#e67e22';
        btnCompras.style.borderBottomColor = '#e67e22';
    }
}


// ============================================================
// HISTÓRICO DE AJUSTES DE INVENTÁRIO
// ============================================================

async function abrirHistoricoAjustes() {
    document.getElementById('modalHistoricoAjustes').classList.add('active');

    // Preencher select de produtos
    const selectProdAjuste = document.getElementById('filtroAjusteProduto');
    if (selectProdAjuste.options.length <= 1) {
        try {
            const resp = await fetch(`${API_URL}?endpoint=produtos`);
            const produtos = await resp.json();
            selectProdAjuste.innerHTML = '<option value="">Todos os produtos</option>';
            if (!Array.isArray(produtos)) throw new Error('Resposta inválida ao carregar produtos');
            produtos.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.nome;
                selectProdAjuste.appendChild(opt);
            });
        } catch(e) { console.error(e); }
    }

    carregarHistoricoAjustes();
}

async function carregarHistoricoAjustes() {
    const tbody = document.getElementById('listaHistoricoAjustes');
    const statsDiv = document.getElementById('statsAjustes');
    const totalInfo = document.getElementById('totalAjustesInfo');

    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:#999;">
        <i class="fas fa-spinner fa-spin fa-2x"></i><br>Carregando...</td></tr>`;

    const produtoId = document.getElementById('filtroAjusteProduto').value;
    const limit = document.getElementById('filtroAjusteLimit').value;

    try {
        let url = `${API_URL}?endpoint=historico_ajustes&limit=${limit}`;
        if (produtoId) url += `&produto_id=${produtoId}`;

        const resp = await fetch(url);
        const rawAjustes = await resp.json();

        // Se a API retornar um objeto de erro em vez de array, trata como erro
        if (!Array.isArray(rawAjustes)) {
            const errMsg = rawAjustes?.error || 'Resposta inválida do servidor';
            throw new Error(errMsg);
        }
        const ajustes = rawAjustes;

        if (!ajustes || ajustes.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:40px;color:#999;">
                <i class="fas fa-history" style="font-size:32px;margin-bottom:8px;display:block;"></i>
                Nenhum ajuste de inventário registrado ainda.<br>
                <small>Ajustes futuros aparecerão aqui com quantidade anterior e nova.</small>
            </td></tr>`;
            statsDiv.innerHTML = '';
            totalInfo.textContent = '';
            return;
        }

        // Estatísticas rápidas
        const aumentos = ajustes.filter(a => a.qtd_nova > a.qtd_anterior).length;
        const reducoes = ajustes.filter(a => a.qtd_nova < a.qtd_anterior).length;
        const semAlteracao = ajustes.filter(a => a.qtd_nova == a.qtd_anterior).length;

        statsDiv.innerHTML = `
            <div style="background:#d5f5e3;border-radius:8px;padding:10px 16px;flex:1;min-width:120px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#27ae60;">${aumentos}</div>
                <div style="font-size:11px;color:#1a7a43;">↑ Aumentos</div>
            </div>
            <div style="background:#fde8d8;border-radius:8px;padding:10px 16px;flex:1;min-width:120px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#e74c3c;">${reducoes}</div>
                <div style="font-size:11px;color:#a93226;">↓ Reduções</div>
            </div>
            <div style="background:#eaf2ff;border-radius:8px;padding:10px 16px;flex:1;min-width:120px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#2980b9;">${ajustes.length}</div>
                <div style="font-size:11px;color:#1a6090;">Total de Ajustes</div>
            </div>
        `;

        // Montar linhas da tabela
        let html = '';
        ajustes.forEach(a => {
            const qtdAntes = parseInt(a.qtd_anterior);
            const qtdDepois = parseInt(a.qtd_nova);
            const variacao = qtdDepois - qtdAntes;
            const variacaoStr = variacao > 0
                ? `<span style="color:#27ae60;font-weight:600;">+${variacao}</span>`
                : variacao < 0
                    ? `<span style="color:#e74c3c;font-weight:600;">${variacao}</span>`
                    : `<span style="color:#999;">0</span>`;

            const qtdAntesStyle = variacao < 0
                ? 'color:#e74c3c;font-weight:600;'
                : 'color:#666;';
            const qtdDepoisStyle = variacao > 0
                ? 'color:#27ae60;font-weight:600;'
                : variacao < 0
                    ? 'color:#e74c3c;font-weight:600;'
                    : 'color:#666;';

            const dataFmt = a.data_ajuste
                ? new Date(a.data_ajuste.replace(' ', 'T')).toLocaleString('pt-BR', {
                    day:'2-digit', month:'2-digit', year:'numeric',
                    hour:'2-digit', minute:'2-digit'
                  })
                : '-';

            const produtoNome = a.produto_nome_atual || a.produto_nome || '-';
            const justificativa = a.justificativa
                ? a.justificativa.replace(/^\[AJUSTE\]\s*/,'').replace(/^\[EDIÇÃO\]\s*/,'<span style="background:#f39c12;color:#fff;font-size:10px;padding:1px 5px;border-radius:3px;margin-right:4px;">EDIÇÃO</span>')
                : '<span style="color:#ccc;">—</span>';
            const usuario = a.usuario_nome || 'Sistema';

            const rowBg = variacao > 0 ? '#f0fff4' : variacao < 0 ? '#fff5f5' : '';

            html += `
                <tr style="border-bottom:1px solid #f0f0f0;${rowBg ? 'background:' + rowBg + ';' : ''}">
                    <td style="padding:9px 8px;white-space:nowrap;font-size:12px;color:#666;">${dataFmt}</td>
                    <td style="padding:9px 8px;font-weight:500;">${produtoNome}</td>
                    <td style="padding:9px 8px;text-align:center;${qtdAntesStyle}">${qtdAntes}</td>
                    <td style="padding:9px 4px;text-align:center;color:#999;">→</td>
                    <td style="padding:9px 8px;text-align:center;${qtdDepoisStyle}">${qtdDepois}</td>
                    <td style="padding:9px 8px;text-align:center;">${variacaoStr}</td>
                    <td style="padding:9px 8px;max-width:250px;font-size:12px;">${justificativa}</td>
                    <td style="padding:9px 8px;font-size:12px;color:#666;white-space:nowrap;">
                        <i class="fas fa-user" style="margin-right:4px;"></i>${usuario}
                    </td>
                </tr>`;
        });

        tbody.innerHTML = html;
        totalInfo.textContent = `Exibindo ${ajustes.length} registro(s)`;

    } catch(err) {
        console.error('Erro ao carregar histórico de ajustes:', err);
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:30px;color:#e74c3c;">
            <i class="fas fa-exclamation-triangle"></i> Erro ao carregar histórico. Verifique o console (F12).
        </td></tr>`;
    }
}

// ══════════════════════════════════════════════════════════════════
// MOTOR DE AUTOCOMPLETE — campos de busca no modal de movimentações
// ══════════════════════════════════════════════════════════════════

// Mapeia campo → {array, labelFn, subFn, badgeFn}
function acGetConfig(campo) {
    if (campo === 'movProduto') {
        return {
            data: () => window._movProdutos || [],
            match: (item, q) => item.nome.toLowerCase().includes(q) ||
                                (item.codigo_barras || '').toLowerCase().includes(q),
            label: item => item.nome,
            sub: item => {
                const parts = [];
                if (item.codigo_barras) parts.push('Cód: ' + item.codigo_barras);
                parts.push('Custo: R$ ' + parseFloat(item.preco_custo).toFixed(2).replace('.',','));
                parts.push('Venda: R$ ' + parseFloat(item.preco_venda).toFixed(2).replace('.',','));
                return parts.join(' · ');
            },
            badge: item => {
                const e = item.estoque_atual;
                if (e <= 0)  return { txt: 'Sem estoque',  cls: 'ac-badge-empty' };
                if (e < 10)  return { txt: 'Estoque: ' + e, cls: 'ac-badge-low'   };
                return              { txt: 'Estoque: ' + e, cls: 'ac-badge-ok'    };
            },
            infoFn: item => `<i class="fas fa-box"></i> <strong>${item.nome}</strong> &nbsp;|&nbsp; Estoque: <strong>${item.estoque_atual}</strong> un.`,
            onSelect: () => { atualizarPrecoMovimentacao(); calcularTotalMovimentacao(); }
        };
    }
    if (campo === 'movFornecedor') {
        return {
            data: () => window._movFornecedores || [],
            match: (item, q) => item.nome.toLowerCase().includes(q) ||
                                (q.replace(/\D/g,'').length > 0 && (item.cnpj || '').replace(/\D/g,'').includes(q.replace(/\D/g,''))),
            label: item => item.nome,
            sub: item => item.cnpj ? 'CNPJ: ' + item.cnpj : '',
            badge: null,
            infoFn: item => `<i class="fas fa-truck"></i> <strong>${item.nome}</strong>`,
            onSelect: null
        };
    }
    if (campo === 'movCliente') {
        return {
            data: () => window._movClientes || [],
            match: (item, q) => item.nome.toLowerCase().includes(q) ||
                                (q.replace(/\D/g,'').length > 0 && (item.cpf_cnpj || '').replace(/\D/g,'').includes(q.replace(/\D/g,''))),
            label: item => item.nome,
            sub: item => item.cpf_cnpj ? 'CPF/CNPJ: ' + item.cpf_cnpj : '',
            badge: null,
            infoFn: item => `<i class="fas fa-user"></i> <strong>${item.nome}</strong>`,
            onSelect: null
        };
    }
    return null;
}

// Abre o dropdown com todos os itens (ao ganhar foco)
function acAbrir(campo) {
    acFiltrar(campo, true);
}

// Filtra itens conforme texto digitado
function acFiltrar(campo, mostrarTodos = false) {
    const cfg = acGetConfig(campo);
    if (!cfg) return;

    const inputEl = document.getElementById(campo + 'Search');
    const dropEl  = document.getElementById('drop' + campo.charAt(0).toUpperCase() + campo.slice(1));
    if (!inputEl || !dropEl) return;

    const q = mostrarTodos ? '' : inputEl.value.trim().toLowerCase();
    const dados = cfg.data();
    const filtrados = q === '' ? dados : dados.filter(item => cfg.match(item, q));

    if (filtrados.length === 0) {
        dropEl.innerHTML = `<div class="ac-empty"><i class="fas fa-search"></i>Nenhum resultado para "<strong>${inputEl.value}</strong>"</div>`;
    } else {
        dropEl.innerHTML = filtrados.slice(0, 80).map(item => {
            const badge = cfg.badge ? cfg.badge(item) : null;
            const badgeHtml = badge ? `<span class="ac-item-badge ${badge.cls}">${badge.txt}</span>` : '';
            const sub = cfg.sub(item);
            return `<div class="ac-item" data-id="${item.id}" onclick="acSelecionar('${campo}', ${item.id})">
                <div class="ac-item-name">${cfg.label(item)}${badgeHtml}</div>
                ${sub ? `<div class="ac-item-sub">${sub}</div>` : ''}
            </div>`;
        }).join('');
    }

    dropEl.classList.add('open');

    // Fechar ao clicar fora
    setTimeout(() => {
        document.addEventListener('click', function fechaAc(e) {
            const wrap = document.getElementById('wrap' + campo.charAt(0).toUpperCase() + campo.slice(1));
            if (wrap && !wrap.contains(e.target)) {
                dropEl.classList.remove('open');
                document.removeEventListener('click', fechaAc);
            }
        });
    }, 10);
}

// Seleciona um item do dropdown
function acSelecionar(campo, id) {
    const cfg = acGetConfig(campo);
    if (!cfg) return;

    const item = cfg.data().find(i => String(i.id) === String(id));
    if (!item) return;

    const inputEl  = document.getElementById(campo + 'Search');
    const hiddenEl = document.getElementById(campo);
    const dropEl   = document.getElementById('drop' + campo.charAt(0).toUpperCase() + campo.slice(1));
    const infoEl   = document.getElementById(campo + 'Info');

    if (inputEl)  inputEl.value  = cfg.label(item);
    if (hiddenEl) hiddenEl.value = item.id;
    if (dropEl)   dropEl.classList.remove('open');
    if (infoEl && cfg.infoFn) {
        infoEl.innerHTML = cfg.infoFn(item);
        infoEl.style.display = 'flex';
    }

    if (cfg.onSelect) cfg.onSelect(item);
}

// Limpa a seleção de um campo
function acLimpar(campo) {
    const inputEl  = document.getElementById(campo + 'Search');
    const hiddenEl = document.getElementById(campo);
    const dropEl   = document.getElementById('drop' + campo.charAt(0).toUpperCase() + campo.slice(1));
    const infoEl   = document.getElementById(campo + 'Info');

    if (inputEl)  inputEl.value  = '';
    if (hiddenEl) hiddenEl.value = '';
    if (dropEl)   dropEl.classList.remove('open');
    if (infoEl)   infoEl.style.display = 'none';

    // Limpar preço se foi o produto
    if (campo === 'movProduto') {
        document.getElementById('movValorUnitario').value = '';
        document.getElementById('movValorTotal').value = '';
    }
}

// Seta valor programaticamente (usado ao editar movimentação)
function acSetValor(campo, id, dados) {
    if (!id) { acLimpar(campo); return; }
    const item = dados.find(i => String(i.id) === String(id));
    if (item) {
        acSelecionar(campo, id);
    } else {
        // Dados ainda não carregados — aguardar e tentar novamente
        setTimeout(() => {
            const cfg = acGetConfig(campo);
            if (cfg) {
                const it = cfg.data().find(i => String(i.id) === String(id));
                if (it) acSelecionar(campo, id);
            }
        }, 500);
    }
}

// Suporte a navegação pelo teclado dentro do dropdown
document.addEventListener('keydown', function(e) {
    if (!['ArrowDown','ArrowUp','Enter','Escape'].includes(e.key)) return;
    const dropAberto = document.querySelector('.ac-dropdown.open');
    if (!dropAberto) return;

    const itens = Array.from(dropAberto.querySelectorAll('.ac-item'));
    if (itens.length === 0) return;

    let atual = dropAberto.querySelector('.ac-item.selected');
    let idx = atual ? itens.indexOf(atual) : -1;

    if (e.key === 'Escape') {
        dropAberto.classList.remove('open');
        e.stopPropagation();
        return;
    }
    if (e.key === 'ArrowDown') {
        e.preventDefault(); e.stopPropagation();
        idx = Math.min(idx + 1, itens.length - 1);
    }
    if (e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation();
        idx = Math.max(idx - 1, 0);
    }
    if (e.key === 'Enter' && atual) {
        e.preventDefault(); e.stopPropagation();
        atual.click();
        return;
    }

    itens.forEach(i => i.classList.remove('selected'));
    if (idx >= 0) {
        itens[idx].classList.add('selected');
        itens[idx].scrollIntoView({ block: 'nearest' });
    }
});

console.log('✅ Motor de Autocomplete carregado — movimentações v29');
