# 🛡️ Sistema de Validação Implementado - v2.3

## ✅ Melhorias Realizadas

### 1. **Limitação de Caracteres nos Campos**
Todos os campos agora têm limite de caracteres para evitar digitação excessiva:

- **Telefone**: Máximo 15 caracteres (formatado: `(99) 99999-9999`)
- **CPF**: Máximo 11 dígitos (formatado: `999.999.999-99`)
- **CNPJ**: Máximo 14 dígitos (formatado: `99.999.999/9999-99`)
- **CPF/CNPJ**: Máximo 18 caracteres (detecta automaticamente)
- **CEP**: Máximo 9 caracteres (formatado: `99999-999`)

### 2. **Validação em Tempo Real (onBlur)**
Ao sair de qualquer campo, o sistema valida automaticamente:

#### **CPF/CNPJ**
- ✓ Verifica se o número de dígitos está correto (11 para CPF, 14 para CNPJ)
- ✓ Valida dígitos verificadores usando algoritmo oficial
- ✓ Rejeita números com todos os dígitos iguais (ex: 111.111.111-11)
- ✓ Mostra mensagem de erro visual se inválido

#### **Email**
- ✓ Valida formato de email (precisa ter @ e domínio)
- ✓ Mostra mensagem de erro se formato inválido
- ✓ Exemplo: `usuario@exemplo.com`

#### **Telefone**
- ✓ Aceita telefone fixo (10 dígitos) ou celular (11 dígitos)
- ✓ Valida quantidade de dígitos
- ✓ Mostra mensagem de erro se inválido

#### **CEP**
- ✓ Valida que o CEP tem exatamente 8 dígitos
- ✓ Mostra mensagem de erro se inválido

### 3. **Bloqueio de Cadastro com Erros**
O sistema agora **impede o cadastro** se houver campos preenchidos incorretamente:

- ❌ Se CPF/CNPJ estiver inválido → não permite salvar
- ❌ Se email estiver mal formatado → não permite salvar
- ❌ Se telefone estiver incompleto → não permite salvar
- ❌ Se CEP estiver incompleto → não permite salvar

**Mensagem exibida**: "Por favor, corrija os erros no formulário antes de salvar!"

### 4. **Feedback Visual**
Campos com erro ficam destacados:

- 🔴 **Borda vermelha** no campo inválido
- 🔴 **Fundo levemente vermelho** para destaque
- ⚠️ **Mensagem de erro** abaixo do campo explicando o problema
- ✅ **Erro some automaticamente** quando o campo é corrigido

---

## 📝 Módulos Atualizados

### ✅ **Clientes**
- CPF/CNPJ com validação
- Telefone com validação
- Email com validação
- CEP com validação

### ✅ **Fornecedores**
- CNPJ com validação
- Telefone com validação
- Email com validação
- CEP com validação

---

## 🆕 Novos Arquivos

### **validacoes.js**
Arquivo novo com todas as funções de validação:
- `validarEmail(email)` - Valida formato de email
- `validarTelefone(telefone)` - Valida telefone (10 ou 11 dígitos)
- `validarCEP(cep)` - Valida CEP (8 dígitos)
- `validarCpfCnpjOnBlur(inputId)` - Valida CPF/CNPJ ao sair do campo
- `validarCnpjOnBlur(inputId)` - Valida CNPJ ao sair do campo
- `validarEmailOnBlur(inputId)` - Valida email ao sair do campo
- `validarTelefoneOnBlur(inputId)` - Valida telefone ao sair do campo
- `validarCepOnBlur(inputId)` - Valida CEP ao sair do campo
- `mostrarErro(inputId, mensagem)` - Mostra mensagem de erro
- `limparErro(inputId)` - Limpa mensagem de erro

---

## 🔧 Arquivos Modificados

### **masks.js**
- Adicionado limite de caracteres em todas as máscaras
- `mascaraTelefone()` - Limite de 11 dígitos
- `mascaraCPF()` - Limite de 11 dígitos
- `mascaraCNPJ()` - Limite de 14 dígitos
- `mascaraCpfCnpj()` - Limite de 14 dígitos
- `mascaraCEP()` - Limite de 8 dígitos

### **app.js**
- `salvarCliente()` - Adicionada validação antes de salvar
- `salvarFornecedor()` - Adicionada validação antes de salvar

### **sections/clientes.php**
- Adicionado `maxlength` em todos os campos
- Adicionado `onblur` com validação em CPF/CNPJ, telefone, email e CEP

### **sections/fornecedores.php**
- Adicionado `maxlength` em todos os campos
- Adicionado `onblur` com validação em CNPJ, telefone, email e CEP

### **style.css**
- Adicionado estilos para campos com erro (`.input-erro`)
- Adicionado estilos para mensagens de erro (`.campo-erro`)

### **index.php**
- Adicionado carregamento do arquivo `validacoes.js`
- Adicionado inicialização automática das validações

---

## 🎯 Como Funciona

### Exemplo de uso:
1. Usuário preenche o campo CPF/CNPJ
2. Ao sair do campo (onBlur), a validação é executada
3. Se inválido:
   - Campo fica com borda vermelha
   - Aparece mensagem: "⚠ CPF inválido! Verifique os dados digitados."
4. Se tentar salvar com erro:
   - Sistema bloqueia
   - Mostra alerta: "Por favor, corrija os erros no formulário antes de salvar!"
5. Ao corrigir o campo:
   - Erro desaparece automaticamente
   - Campo volta ao normal

---

## 🚀 Compatibilidade

✅ Funciona em todos os navegadores modernos
✅ Validações 100% em JavaScript (lado do cliente)
✅ Não quebra funcionalidades existentes
✅ Campos opcionais podem ficar vazios (validação só ocorre se preenchido)

---

## 📌 Observações Importantes

1. **Campos obrigatórios**: Apenas o campo "Nome" continua obrigatório. Os demais campos (CPF/CNPJ, telefone, email, CEP) são opcionais, mas SE preenchidos, DEVEM ser válidos.

2. **Validação inteligente**: A validação só acontece quando o usuário sai do campo (onBlur), não durante a digitação, para não incomodar.

3. **Mensagens claras**: Todas as mensagens de erro são em português claro, explicando o problema.

4. **Segurança**: As máscaras impedem digitação excessiva, protegendo contra erros de digitação.

---

## 🎉 Resultado Final

O sistema agora está muito mais robusto e profissional, com validação completa de dados nos módulos de **Clientes** e **Fornecedores**, impedindo cadastros com informações incorretas!
