<?php
/* Reçoit le formulaire de contact et l'envoie par e-mail.
   1. Indiquez votre adresse ci-dessous.
   2. Dans js/config.js, mettez  formEndpoint: 'contact.php'  */
$destinataire = '';            // l'adresse qui reçoit les demandes
$expediteur   = '';            // une adresse de votre domaine, ex. site@votre-domaine.fr (sinon : destinataire)

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function fin(int $code, string $m): void { http_response_code($code); echo json_encode(['message' => $m], JSON_UNESCAPED_UNICODE); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fin(405, 'Méthode non autorisée');
if (!filter_var($destinataire, FILTER_VALIDATE_EMAIL)) fin(503, 'Adresse de réception non configurée');
$brut = file_get_contents('php://input', false, null, 0, 30000);
$d = json_decode($brut, true);
if (!is_array($d)) fin(400, 'Demande illisible');
if (!empty($d['site'])) fin(200, 'Reçu');   // champ piège rempli : c'est un robot

$ligne = fn(string $k, int $max = 150): string => mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', is_string($d[$k] ?? null) ? $d[$k] : '') ?? ''), 0, $max);
$nom = $ligne('nom'); $email = $ligne('email'); $projet = $ligne('projet'); $tel = $ligne('telephone', 40); $delai = $ligne('delai', 60); $actuel = $ligne('actuel', 200); $besoins = $ligne('options', 300); $budget = $ligne('budget', 60);
$message = mb_substr(trim(is_string($d['message'] ?? null) ? str_replace("\0", '', $d['message']) : ''), 0, 8000);
if ($nom === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($message) < 10 || ($d['accord'] ?? '') !== 'oui') fin(422, 'Champs manquants');

// une demande par minute et par visiteur
$verrou = sys_get_temp_dir() . '/opale_' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . __DIR__);
if (is_file($verrou) && time() - filemtime($verrou) < 60) fin(429, 'Patientez une minute avant de renvoyer');

$corps = "Projet : $projet\nNom : $nom\nE-mail : $email\nTéléphone : " . ($tel ?: 'non indiqué') . "\nDélai : " . ($delai ?: 'non précisé') . "\nSite actuel : " . ($actuel ?: 'non indiqué') . "\nBesoins : " . ($besoins ?: 'non précisés') . "\nBudget : " . ($budget ?: 'non indiqué') . "\n\n$message\n";
$entetes = ['From' => 'OpaleWebDesign <' . ($expediteur ?: $destinataire) . '>', 'Reply-To' => $email, 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=utf-8', 'Content-Transfer-Encoding' => '8bit'];
if (!mail($destinataire, mb_encode_mimeheader("Demande de $nom : $projet", 'UTF-8'), $corps, $entetes)) fin(500, 'Envoi impossible');
touch($verrou);
fin(200, 'Reçu');
