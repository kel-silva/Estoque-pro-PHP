<?php
// ================================================================
// upload.php — Upload seguro de imagens
// FIXES: Bug 5 (autenticação), Bug 6 (MIME real via finfo)
// ================================================================
session_start();
header('Content-Type: application/json');

// ---------------------------------------------------------------
// BUG 5 FIX: Verificar autenticação antes de qualquer coisa
// ---------------------------------------------------------------
if (!isset($_SESSION['usuario_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'error' => 'Acesso não autorizado. Faça login primeiro.']);
    exit;
}

// Diretório de upload (relativo à raiz do projeto)
$uploadDir = 'uploads/';

// Criar diretório se não existir
if (!file_exists($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

// Verificar se recebeu arquivo
if (!isset($_FILES['foto']) || $_FILES['foto']['error'] !== UPLOAD_ERR_OK) {
    echo json_encode(['success' => false, 'error' => 'Nenhum arquivo enviado ou erro no upload']);
    exit;
}

$file = $_FILES['foto'];

// ---------------------------------------------------------------
// BUG 6 FIX: Validar tipo REAL via finfo (não confiar no cliente)
// ---------------------------------------------------------------
$allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
$allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

// Checar extensão
$extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
if (!in_array($extension, $allowedExtensions)) {
    echo json_encode(['success' => false, 'error' => 'Extensão de arquivo não permitida. Use JPG, PNG, GIF ou WEBP']);
    exit;
}

// Checar MIME real pelo conteúdo do arquivo (não pelo que o cliente declarou)
if (function_exists('finfo_open')) {
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $realMime = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);
} else {
    // Fallback: mime_content_type
    $realMime = mime_content_type($file['tmp_name']);
}

if (!in_array($realMime, $allowedTypes)) {
    echo json_encode(['success' => false, 'error' => 'Tipo de arquivo inválido. O conteúdo do arquivo não é uma imagem permitida.']);
    exit;
}

// Garantir que extensão bate com o MIME real
$mimeToExt = [
    'image/jpeg' => ['jpg', 'jpeg'],
    'image/png'  => ['png'],
    'image/gif'  => ['gif'],
    'image/webp' => ['webp'],
];
$validExtsForMime = $mimeToExt[$realMime] ?? [];
if (!in_array($extension, $validExtsForMime)) {
    // Corrigir extensão automaticamente com base no MIME real
    $extension = $validExtsForMime[0];
}

// Validar tamanho (máximo 5MB)
$maxSize = 5 * 1024 * 1024; // 5MB
if ($file['size'] > $maxSize) {
    echo json_encode(['success' => false, 'error' => 'Arquivo muito grande. Máximo 5MB']);
    exit;
}

// Gerar nome único para o arquivo (sem usar nome original do cliente)
$fileName = uniqid('img_', true) . '_' . time() . '.' . $extension;
$targetPath = $uploadDir . $fileName;

// Mover arquivo para o diretório de upload
if (move_uploaded_file($file['tmp_name'], $targetPath)) {
    echo json_encode([
        'success'  => true,
        'path'     => $targetPath,   // uploads/xxxxx.jpg (caminho relativo)
        'filename' => $fileName
    ]);
} else {
    echo json_encode(['success' => false, 'error' => 'Erro ao salvar arquivo. Verifique permissões do diretório.']);
}
?>
