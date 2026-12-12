import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "../components/ui/Text";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { colors, fonts, layout, radii, spacing, type } from "../components/theme";
import { defineStrings } from "../lib/i18n";
import { useMembership } from "../lib/membership";
import { goBack } from "../lib/nav";
import { lastPlusError, monthlySaving, MONTHLY_SKU, PLUS_SKU, usePlus, type PlusSku } from "../lib/plus";
import { logFunnel } from "../lib/funnel";
import { useWebPay } from "../lib/webPay";
import { supabase } from "../lib/supabase";
import ReferralCodeField from "../components/ReferralCodeField";
import CancelSheet from "../components/CancelSheet";
import { savedBring, shareInvite, type Bring } from "../lib/inviteShare";
import { myReferral, pendingCode, useBothGetWeek, type ReferralInfo } from "../lib/referral";

// The paywall every account sees before the map (Danzo+ for everyone).
// Account (delete / log out), Terms and Privacy stay reachable from here.
const t = defineStrings({
  en: {
    webPay: "Pay on the web · {price}/month",
    webFine: "Web payments are processed by Stripe and renew monthly until you cancel. Cancel anytime in Danzo+ > Manage subscription.",
    webError: "Couldn't open the web payment. Try again.",
    webChecking: "Checking your payment…",
    members: "Members",
    best_friend_a: "Start with ",
    best_friend_b: "your best friend.",
    coworker_a: "Start with ",
    coworker_b: "a coworker.",
    someone_new_a: "Start with ",
    someone_new_b: "someone new.",
    in_a: "Let's get you ",
    in_b: "in.",
    joinBoth: "They join, and you both get a week on us. No limit.",
    joinOne: "They join, and you get a week on us. No limit.",
    bringBoth: "Bring one friend. They join, and you both get a week on us. No limit.",
    bringOne: "Bring one friend. They join, and you get a week on us. No limit.",
    own: "Or start on your own.",
    why: "We charge so everyone here actually wants to go out and meet people.",
    invite: "Invite a friend",
    inviteBest: "Text my best friend",
    inviteCoworker: "Invite a coworker",
    weekly: "{price} a week",
    weeklyNoPrice: "Join weekly",
    monthlySave: "Save with monthly: {price} a month",
    monthly: "{price} a month",
    monthlyNoPrice: "Join monthly",
    saving: "{n}% less than paying by the week.",
    includes: "Danzo+: see who's going, unlimited sparks, posts at events and 48-hour matches.",
    fine:
      "Weekly auto-renewing subscription, {price} a week until canceled. Cancel anytime in your Apple ID settings at least 24 hours before the period ends. Payment is charged to your Apple ID.",
    fineNoPrice:
      "Weekly auto-renewing subscription until canceled. Apple shows the price before you pay. Cancel anytime in your Apple ID settings at least 24 hours before the period ends. Payment is charged to your Apple ID.",
    fineBoth:
      "Auto-renewing subscription: {week} every week or {month} every month, until canceled. Cancel anytime in your Apple ID settings at least 24 hours before the period ends. Payment is charged to your Apple ID.",
    fineMonth:
      "Monthly auto-renewing subscription, {price} a month until canceled. Cancel anytime in your Apple ID settings at least 24 hours before the period ends. Payment is charged to your Apple ID.",
    fineMonthNoPrice:
      "Monthly auto-renewing subscription until canceled. Apple shows the price before you pay. Cancel anytime in your Apple ID settings at least 24 hours before the period ends. Payment is charged to your Apple ID.",
    checking: "Checking your subscription…",
    restore: "Restore purchase",
    terms: "Terms of Use",
    privacy: "Privacy",
    account: "Delete account",
    logout: "Log out",
    pending: "Your purchase is waiting for approval. Danzo+ turns on as soon as it goes through.",
    failed: "Couldn't complete the purchase. Try again.",
    restored: "Danzo+ restored.",
    nothing: "No Danzo+ subscription found for this Apple ID.",
    previewDone: "Purchase works. This demo account is exempt, so nothing changes.",
    close: "Close",
    haveCode: "Got an invite code?",
    myInvites: "Your invites",
    waiting: "Waiting for your friend to sign up. As soon as they finish their profile, your week starts.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "invite" : "invites"} sent`,
    signingN: "{n} signing up",
    joinedN: "{n} joined",
  },
  es: {
    webPay: "Pagar en la web · {price}/mes",
    webFine: "El pago web lo procesa Stripe y se renueva cada mes hasta que lo canceles. Cancela cuando quieras en Danzo+ > Administrar suscripción.",
    webError: "No se pudo abrir el pago web. Intenta de nuevo.",
    webChecking: "Revisando tu pago…",
    members: "Miembros",
    best_friend_a: "Empieza con ",
    best_friend_b: "tu mejor amigo.",
    coworker_a: "Empieza con ",
    coworker_b: "alguien del trabajo.",
    someone_new_a: "Empieza con ",
    someone_new_b: "alguien nuevo.",
    in_a: "Ya casi ",
    in_b: "estás dentro.",
    joinBoth: "Se une, y los dos reciben una semana de nuestra parte. Sin límite.",
    joinOne: "Se une, y recibes una semana de nuestra parte. Sin límite.",
    bringBoth: "Trae a un amigo. Se une, y los dos reciben una semana de nuestra parte. Sin límite.",
    bringOne: "Trae a un amigo. Se une, y recibes una semana de nuestra parte. Sin límite.",
    own: "O empieza por tu cuenta.",
    why: "Cobramos para que todos aquí de verdad quieran salir y conocer gente.",
    invite: "Invitar a un amigo",
    inviteBest: "Escribirle a mi mejor amigo",
    inviteCoworker: "Invitar a alguien del trabajo",
    weekly: "{price} a la semana",
    weeklyNoPrice: "Entrar por semana",
    monthlySave: "Ahorra con el mensual: {price} al mes",
    monthly: "{price} al mes",
    monthlyNoPrice: "Entrar por mes",
    saving: "{n}% menos que pagar por semana.",
    includes: "Danzo+: mira quién va, sparks ilimitados, publica en eventos y matches de 48 horas.",
    fine:
      "Suscripción semanal con renovación automática, {price} a la semana hasta que la canceles. Cancela cuando quieras en los ajustes de tu Apple ID, al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    fineNoPrice:
      "Suscripción semanal con renovación automática hasta que la canceles. Apple te muestra el precio antes de pagar. Cancela cuando quieras en los ajustes de tu Apple ID, al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    fineBoth:
      "Suscripción con renovación automática: {week} cada semana o {month} cada mes, hasta que la canceles. Cancela cuando quieras en los ajustes de tu Apple ID, al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    fineMonth:
      "Suscripción mensual con renovación automática, {price} al mes hasta que la canceles. Cancela cuando quieras en los ajustes de tu Apple ID, al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    fineMonthNoPrice:
      "Suscripción mensual con renovación automática hasta que la canceles. Apple te muestra el precio antes de pagar. Cancela cuando quieras en los ajustes de tu Apple ID, al menos 24 horas antes de que termine el periodo. El cobro se hace a tu Apple ID.",
    checking: "Revisando tu suscripción…",
    restore: "Restaurar compra",
    terms: "Términos de uso",
    privacy: "Privacidad",
    account: "Borrar cuenta",
    logout: "Cerrar sesión",
    pending: "Tu compra está esperando aprobación. Danzo+ se activa en cuanto pase.",
    failed: "No se pudo completar la compra. Inténtalo de nuevo.",
    restored: "Danzo+ restaurado.",
    nothing: "No encontramos una suscripción de Danzo+ en este Apple ID.",
    previewDone: "La compra funciona. Esta cuenta demo está exenta, así que no cambia nada.",
    close: "Cerrar",
    haveCode: "¿Tienes un código de invitación?",
    myInvites: "Tus invitaciones",
    waiting: "Esperando a que tu amigo se registre. En cuanto termine su perfil, tu semana empieza.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "invitación enviada" : "invitaciones enviadas"}`,
    signingN: "{n} registrándose",
    joinedN: (p) => `${p.n} ${p.n === 1 ? "se unió" : "se unieron"}`,
  },
  de: {
    webPay: "Im Web bezahlen · {price}/Monat",
    webFine: "Webzahlungen wickelt Stripe ab; sie verlängern sich monatlich, bis du kündigst. Kündigen jederzeit unter Danzo+ > Abo verwalten.",
    webError: "Die Webzahlung ließ sich nicht öffnen. Versuch es nochmal.",
    webChecking: "Zahlung wird geprüft…",
    members: "Mitglieder",
    best_friend_a: "Fang an mit ",
    best_friend_b: "deinem besten Freund.",
    coworker_a: "Fang an mit ",
    coworker_b: "einem Kollegen.",
    someone_new_a: "Fang an mit ",
    someone_new_b: "jemand Neuem.",
    in_a: "Gleich ",
    in_b: "bist du dabei.",
    joinBoth: "Er macht mit, und ihr bekommt beide eine Woche gratis. Ohne Limit.",
    joinOne: "Er macht mit, und du bekommst eine Woche gratis. Ohne Limit.",
    bringBoth: "Bring einen Freund mit. Er macht mit, und ihr bekommt beide eine Woche gratis. Ohne Limit.",
    bringOne: "Bring einen Freund mit. Er macht mit, und du bekommst eine Woche gratis. Ohne Limit.",
    own: "Oder fang alleine an.",
    why: "Wir verlangen Geld, damit hier alle wirklich rausgehen und Leute treffen wollen.",
    invite: "Freund einladen",
    inviteBest: "Meinem besten Freund schreiben",
    inviteCoworker: "Kollegen einladen",
    weekly: "{price} pro Woche",
    weeklyNoPrice: "Wöchentlich beitreten",
    monthlySave: "Spar mit dem Monatsabo: {price} pro Monat",
    monthly: "{price} pro Monat",
    monthlyNoPrice: "Monatlich beitreten",
    saving: "{n}% günstiger als wöchentlich.",
    includes: "Danzo+: sieh, wer hingeht, unbegrenzte Sparks, Posts bei Events und 48-Stunden-Matches.",
    fine:
      "Wöchentliches Abo mit automatischer Verlängerung, {price} pro Woche bis zur Kündigung. Kündige jederzeit in deinen Apple-ID-Einstellungen, spätestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple ID abgerechnet.",
    fineNoPrice:
      "Wöchentliches Abo mit automatischer Verlängerung bis zur Kündigung. Apple zeigt dir den Preis vor dem Bezahlen. Kündige jederzeit in deinen Apple-ID-Einstellungen, spätestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple ID abgerechnet.",
    fineBoth:
      "Abo mit automatischer Verlängerung: {week} pro Woche oder {month} pro Monat, bis zur Kündigung. Kündige jederzeit in deinen Apple-ID-Einstellungen, spätestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple ID abgerechnet.",
    fineMonth:
      "Monatliches Abo mit automatischer Verlängerung, {price} pro Monat bis zur Kündigung. Kündige jederzeit in deinen Apple-ID-Einstellungen, spätestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple ID abgerechnet.",
    fineMonthNoPrice:
      "Monatliches Abo mit automatischer Verlängerung bis zur Kündigung. Apple zeigt dir den Preis vor dem Bezahlen. Kündige jederzeit in deinen Apple-ID-Einstellungen, spätestens 24 Stunden vor Ende des Zeitraums. Die Zahlung wird über deine Apple ID abgerechnet.",
    checking: "Dein Abo wird geprüft…",
    restore: "Kauf wiederherstellen",
    terms: "Nutzungsbedingungen",
    privacy: "Datenschutz",
    account: "Konto löschen",
    logout: "Abmelden",
    pending: "Dein Kauf wartet auf Freigabe. Danzo+ wird aktiv, sobald er durch ist.",
    failed: "Der Kauf hat nicht geklappt. Versuch es nochmal.",
    restored: "Danzo+ wiederhergestellt.",
    nothing: "Kein Danzo+-Abo für diese Apple ID gefunden.",
    previewDone: "Der Kauf funktioniert. Dieses Demokonto ist ausgenommen, also ändert sich nichts.",
    close: "Schließen",
    haveCode: "Hast du einen Einladungscode?",
    myInvites: "Deine Einladungen",
    waiting: "Wir warten, bis sich dein Freund anmeldet. Sobald sein Profil fertig ist, startet deine Woche.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "Einladung" : "Einladungen"} gesendet`,
    signingN: "{n} melden sich an",
    joinedN: (p) => `${p.n} ${p.n === 1 ? "ist dabei" : "sind dabei"}`,
  },
  fr: {
    webPay: "Payer sur le web · {price}/mois",
    webFine: "Les paiements web sont traités par Stripe et se renouvellent chaque mois jusqu'à résiliation. Résilie à tout moment dans Danzo+ > Gérer l'abonnement.",
    webError: "Impossible d'ouvrir le paiement web. Réessaie.",
    webChecking: "Vérification du paiement…",
    members: "Membres",
    best_friend_a: "Commence avec ",
    best_friend_b: "ton meilleur ami.",
    coworker_a: "Commence avec ",
    coworker_b: "un collègue.",
    someone_new_a: "Commence avec ",
    someone_new_b: "quelqu'un de nouveau.",
    in_a: "Tu y es ",
    in_b: "presque.",
    joinBoth: "Il s'inscrit, et vous recevez tous les deux une semaine offerte. Sans limite.",
    joinOne: "Il s'inscrit, et tu reçois une semaine offerte. Sans limite.",
    bringBoth: "Invite un ami. Il s'inscrit, et vous recevez tous les deux une semaine offerte. Sans limite.",
    bringOne: "Invite un ami. Il s'inscrit, et tu reçois une semaine offerte. Sans limite.",
    own: "Ou commence tout seul.",
    why: "C'est payant pour que tout le monde ici ait vraiment envie de sortir et de rencontrer des gens.",
    invite: "Inviter un ami",
    inviteBest: "Écrire à mon meilleur ami",
    inviteCoworker: "Inviter un collègue",
    weekly: "{price} par semaine",
    weeklyNoPrice: "Rejoindre à la semaine",
    monthlySave: "Économise au mois : {price} par mois",
    monthly: "{price} par mois",
    monthlyNoPrice: "Rejoindre au mois",
    saving: "{n} % de moins qu'à la semaine.",
    includes: "Danzo+ : vois qui y va, sparks illimités, posts aux événements et matchs de 48 heures.",
    fine:
      "Abonnement hebdomadaire à renouvellement automatique, {price} par semaine jusqu'à résiliation. Résilie quand tu veux dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    fineNoPrice:
      "Abonnement hebdomadaire à renouvellement automatique jusqu'à résiliation. Apple t'affiche le prix avant le paiement. Résilie quand tu veux dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    fineBoth:
      "Abonnement à renouvellement automatique : {week} par semaine ou {month} par mois, jusqu'à résiliation. Résilie quand tu veux dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    fineMonth:
      "Abonnement mensuel à renouvellement automatique, {price} par mois jusqu'à résiliation. Résilie quand tu veux dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    fineMonthNoPrice:
      "Abonnement mensuel à renouvellement automatique jusqu'à résiliation. Apple t'affiche le prix avant le paiement. Résilie quand tu veux dans les réglages de ton identifiant Apple, au moins 24 heures avant la fin de la période. Le paiement est débité sur ton identifiant Apple.",
    checking: "Vérification de ton abonnement…",
    restore: "Restaurer l'achat",
    terms: "Conditions d'utilisation",
    privacy: "Confidentialité",
    account: "Supprimer le compte",
    logout: "Se déconnecter",
    pending: "Ton achat attend une validation. Danzo+ s'active dès qu'il passe.",
    failed: "L'achat n'a pas abouti. Réessaie.",
    restored: "Danzo+ restauré.",
    nothing: "Aucun abonnement Danzo+ trouvé pour cet identifiant Apple.",
    previewDone: "L'achat fonctionne. Ce compte démo est exempté, donc rien ne change.",
    close: "Fermer",
    haveCode: "Tu as un code d'invitation ?",
    myInvites: "Tes invitations",
    waiting: "On attend que ton ami s'inscrive. Dès qu'il termine son profil, ta semaine commence.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "invitation envoyée" : "invitations envoyées"}`,
    signingN: "{n} en cours d'inscription",
    joinedN: (p) => `${p.n} ${p.n === 1 ? "inscrit" : "inscrits"}`,
  },
  it: {
    webPay: "Paga sul web · {price}/mese",
    webFine: "I pagamenti web sono gestiti da Stripe e si rinnovano ogni mese finché non disdici. Disdici quando vuoi da Danzo+ > Gestisci abbonamento.",
    webError: "Impossibile aprire il pagamento web. Riprova.",
    webChecking: "Verifica del pagamento…",
    members: "Membri",
    best_friend_a: "Inizia con ",
    best_friend_b: "il tuo migliore amico.",
    coworker_a: "Inizia con ",
    coworker_b: "un collega.",
    someone_new_a: "Inizia con ",
    someone_new_b: "qualcuno di nuovo.",
    in_a: "Ci sei ",
    in_b: "quasi.",
    joinBoth: "Si iscrive, e ricevete entrambi una settimana in regalo. Senza limiti.",
    joinOne: "Si iscrive, e ricevi una settimana in regalo. Senza limiti.",
    bringBoth: "Porta un amico. Si iscrive, e ricevete entrambi una settimana in regalo. Senza limiti.",
    bringOne: "Porta un amico. Si iscrive, e ricevi una settimana in regalo. Senza limiti.",
    own: "Oppure inizia da solo.",
    why: "Facciamo pagare perché qui tutti abbiano davvero voglia di uscire e conoscere gente.",
    invite: "Invita un amico",
    inviteBest: "Scrivi al mio migliore amico",
    inviteCoworker: "Invita un collega",
    weekly: "{price} a settimana",
    weeklyNoPrice: "Iscriviti a settimana",
    monthlySave: "Risparmia col mensile: {price} al mese",
    monthly: "{price} al mese",
    monthlyNoPrice: "Iscriviti al mese",
    saving: "{n}% in meno che pagando a settimana.",
    includes: "Danzo+: vedi chi ci va, sparks illimitati, post agli eventi e match di 48 ore.",
    fine:
      "Abbonamento settimanale a rinnovo automatico, {price} a settimana fino alla disdetta. Disdici quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    fineNoPrice:
      "Abbonamento settimanale a rinnovo automatico fino alla disdetta. Apple ti mostra il prezzo prima di pagare. Disdici quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    fineBoth:
      "Abbonamento a rinnovo automatico: {week} a settimana o {month} al mese, fino alla disdetta. Disdici quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    fineMonth:
      "Abbonamento mensile a rinnovo automatico, {price} al mese fino alla disdetta. Disdici quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    fineMonthNoPrice:
      "Abbonamento mensile a rinnovo automatico fino alla disdetta. Apple ti mostra il prezzo prima di pagare. Disdici quando vuoi nelle impostazioni del tuo ID Apple, almeno 24 ore prima della fine del periodo. Il pagamento viene addebitato sul tuo ID Apple.",
    checking: "Controllo del tuo abbonamento…",
    restore: "Ripristina acquisto",
    terms: "Termini d'uso",
    privacy: "Privacy",
    account: "Elimina account",
    logout: "Esci",
    pending: "Il tuo acquisto è in attesa di approvazione. Danzo+ si attiva appena passa.",
    failed: "Non è stato possibile completare l'acquisto. Riprova.",
    restored: "Danzo+ ripristinato.",
    nothing: "Nessun abbonamento Danzo+ trovato per questo ID Apple.",
    previewDone: "L'acquisto funziona. Questo account demo è esente, quindi non cambia nulla.",
    close: "Chiudi",
    haveCode: "Hai un codice invito?",
    myInvites: "I tuoi inviti",
    waiting: "Aspettiamo che il tuo amico si registri. Appena completa il profilo, la tua settimana inizia.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "invito inviato" : "inviti inviati"}`,
    signingN: "{n} in registrazione",
    joinedN: (p) => `${p.n} ${p.n === 1 ? "iscritto" : "iscritti"}`,
  },
  pt: {
    webPay: "Pagar na web · {price}/mês",
    webFine: "Os pagamentos web são processados pela Stripe e renovam-se todos os meses até cancelares. Cancela quando quiseres em Danzo+ > Gerir subscrição.",
    webError: "Não foi possível abrir o pagamento web. Tenta outra vez.",
    webChecking: "A verificar o pagamento…",
    members: "Membros",
    best_friend_a: "Começa com ",
    best_friend_b: "o teu melhor amigo.",
    coworker_a: "Começa com ",
    coworker_b: "um colega.",
    someone_new_a: "Começa com ",
    someone_new_b: "alguém novo.",
    in_a: "Já estás ",
    in_b: "quase dentro.",
    joinBoth: "Ele junta-se, e ambos recebem uma semana por nossa conta. Sem limite.",
    joinOne: "Ele junta-se, e recebes uma semana por nossa conta. Sem limite.",
    bringBoth: "Traz um amigo. Ele junta-se, e ambos recebem uma semana por nossa conta. Sem limite.",
    bringOne: "Traz um amigo. Ele junta-se, e recebes uma semana por nossa conta. Sem limite.",
    own: "Ou começa por tua conta.",
    why: "Cobramos para que todos aqui queiram mesmo sair e conhecer pessoas.",
    invite: "Convidar um amigo",
    inviteBest: "Escrever ao meu melhor amigo",
    inviteCoworker: "Convidar um colega",
    weekly: "{price} por semana",
    weeklyNoPrice: "Aderir à semana",
    monthlySave: "Poupa com o mensal: {price} por mês",
    monthly: "{price} por mês",
    monthlyNoPrice: "Aderir ao mês",
    saving: "{n}% menos do que pagar à semana.",
    includes: "Danzo+: vê quem vai, sparks ilimitados, publicações em eventos e matches de 48 horas.",
    fine:
      "Subscrição semanal com renovação automática, {price} por semana até cancelares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    fineNoPrice:
      "Subscrição semanal com renovação automática até cancelares. A Apple mostra-te o preço antes de pagares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    fineBoth:
      "Subscrição com renovação automática: {week} por semana ou {month} por mês, até cancelares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    fineMonth:
      "Subscrição mensal com renovação automática, {price} por mês até cancelares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    fineMonthNoPrice:
      "Subscrição mensal com renovação automática até cancelares. A Apple mostra-te o preço antes de pagares. Cancela quando quiseres nas definições do teu ID Apple, pelo menos 24 horas antes do fim do período. O pagamento é cobrado no teu ID Apple.",
    checking: "A verificar a tua subscrição…",
    restore: "Restaurar compra",
    terms: "Termos de utilização",
    privacy: "Privacidade",
    account: "Eliminar conta",
    logout: "Terminar sessão",
    pending: "A tua compra está à espera de aprovação. O Danzo+ ativa-se assim que passar.",
    failed: "Não foi possível concluir a compra. Tenta outra vez.",
    restored: "Danzo+ restaurado.",
    nothing: "Não encontrámos nenhuma subscrição Danzo+ neste ID Apple.",
    previewDone: "A compra funciona. Esta conta demo está isenta, por isso nada muda.",
    close: "Fechar",
    haveCode: "Tens um código de convite?",
    myInvites: "Os teus convites",
    waiting: "À espera que o teu amigo se registe. Assim que terminar o perfil, a tua semana começa.",
    sentN: (p) => `${p.n} ${p.n === 1 ? "convite enviado" : "convites enviados"}`,
    signingN: "{n} a registar-se",
    joinedN: (p) => `${p.n} ${p.n === 1 ? "juntou-se" : "juntaram-se"}`,
  },
});

export default function JoinScreen() {
  const router = useRouter();
  const member = useMembership();
  const { info, plans, buy, restore, sync, refresh } = usePlus();
  // plan_weekly off (from Dec 18): monthly is the only plan
  const monthlyOnly = !plans.weeklyOn;
  const price = monthlyOnly ? null : plans.weekly?.price ?? null;
  // Only next to a weekly price people can compare it with
  const month = monthlyOnly ? plans.monthly : price ? plans.monthly : null;
  const saving = month && !monthlyOnly ? monthlySaving(plans) : null;
  const { preview, from, with: withWho } = useLocalSearchParams<{ preview?: string; from?: string; with?: string }>();
  // Coming from "Who would you bring?" the title follows the answer; from
  // anywhere else (reopened, expired) it's the general one
  const variant =
    from === "ready" && (withWho === "best_friend" || withWho === "coworker" || withWho === "someone_new") ? withWho : "in";
  const previewing = preview === "1";
  // US App Store: pay on the web with Stripe (James, Dec 9). Off until
  // app_config stripe_web = on; never in the App Review preview.
  const web = useWebPay(
    async () => {
      const ok = (await refresh()).active;
      if (ok) await member.refresh();
      return ok;
    },
    t("webError"),
    "join"
  );
  const showWeb = !previewing && web.plan.on && !!web.plan.price;
  const compact = useWindowDimensions().height < 740;
  const [busy, setBusy] = useState<PlusSku | "restore" | null>(null);
  const lastPlan = useRef<PlusSku>(PLUS_SKU);
  // Renewals reach the server only when the app re-sends them: check first,
  // so someone who already pays never sees a "Subscribe" button
  const [checking, setChecking] = useState(!previewing);

  useEffect(() => {
    if (previewing) return;
    let cancelled = false;
    (async () => {
      await sync();
      await member.refresh();
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewing]);

  // A purchase approved later (Ask to Buy) lets them in on its own
  useEffect(() => {
    if (!previewing && info.active) member.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewing, info.active]);

  // Paid (or exempt): on to the map. The App Review preview stays open.
  useEffect(() => {
    if (!previewing && !checking && member.loaded && !member.needsPaywall) {
      router.replace("/(tabs)/map");
    }
  }, [previewing, checking, member.loaded, member.needsPaywall, router]);

  // Referrals (1.0.19): someone who invited friends sees that we're waiting on
  // them, and gets in on their own as soon as one finishes their profile.
  const [ref, setRef] = useState<ReferralInfo | null>(null);
  useEffect(() => {
    if (previewing || checking) return;
    let alive = true;
    const tick = async () => {
      const r = await myReferral();
      if (!alive) return;
      setRef(r);
      if (r?.accessUntil) member.refresh();
    };
    tick();
    const timer = setInterval(tick, 20000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewing, checking]);
  const invited = !!ref && (ref.shares > 0 || ref.pending > 0);
  const both = useBothGetWeek();
  const [bring, setBring] = useState<Bring | null>(null);
  const scroll = useRef<ScrollView>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [cancelSheet, setCancelSheet] = useState(false);
  useEffect(() => {
    savedBring().then(setBring);
  }, []);
  useEffect(() => {
    if (invited && !previewing) logFunnel("wait_view");
  }, [invited, previewing]);
  // Someone who came with a link sees right away if it worked
  useEffect(() => {
    if (ref?.canUseCode) {
      pendingCode().then((c) => c && setCodeOpen(true));
      if (!previewing) logFunnel("code_view", null, "paywall");
    }
  }, [ref?.canUseCode, previewing]);

  // Left the app from the paywall
  useEffect(() => {
    if (previewing) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") logFunnel("paywall_close", null, "background");
    });
    return () => sub.remove();
  }, [previewing]);

  async function invite(origin: "paywall" | "cancel") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (origin === "paywall" && !previewing) logFunnel("paywall_invite_tap");
    const ok = await shareInvite(origin, ref, bring === "best_friend");
    if (ok) {
      setRef((cur) => (cur ? { ...cur, shares: cur.shares + 1 } : cur));
      setCancelSheet(false);
    }
  }

  // Someone who has to pay sees the paywall (not the App Review preview)
  useEffect(() => {
    if (!previewing && !checking && member.needsPaywall) logFunnel("paywall_view", null, `join:${variant}`);
  }, [previewing, checking, member.needsPaywall]);

  // Which plans were on the screen, to compare what people pick
  useEffect(() => {
    if (previewing || checking || !member.needsPaywall || !(price || (monthlyOnly && month))) return;
    logFunnel("plans_shown", null, monthlyOnly ? "monthly" : month ? `weekly_monthly:${saving ?? 0}` : "weekly");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewing, checking, member.needsPaywall, !!price, !!month, monthlyOnly]);

  async function onBuy(sku: PlusSku) {
    if (busy) return;
    lastPlan.current = sku;
    const name = sku === MONTHLY_SKU ? "monthly" : "weekly";
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(sku);
    if (!previewing) logFunnel("purchase_start", null, `join:${name}`);
    const r = await buy(sku);
    if (!previewing) {
      logFunnel(
        r === "ok" ? "purchase_ok" : r === "cancelled" ? "purchase_cancel" : r === "pending" ? "purchase_pending" : "purchase_error",
        null,
        r === "error" ? `${name}:${lastPlusError() ?? ""}` : `join:${name}`
      );
    }
    if (r === "ok") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await member.refresh();
      setBusy(null);
      if (previewing) Alert.alert("Danzo+", t("previewDone"), [{ text: "OK", onPress: () => goBack(router) }]);
      // The effect above moves people with access on to the map
      return;
    }
    setBusy(null);
    if (r === "cancelled") setCancelSheet(true);
    else if (r === "pending") Alert.alert("Danzo+", t("pending"));
    else if (r === "error") {
      const why = lastPlusError();
      Alert.alert("Danzo+", t("failed") + (why ? `\n\n(${why})` : ""));
    }
  }

  // Leaving or switching accounts never needs "Delete account"
  async function logOut() {
    logFunnel("logout", null, "paywall");
    // Unlike Settings > Log out, the push token is KEPT (James, Dec 5): people
    // who leave at the paywall can still be won back with a push. If another
    // account signs in on this phone, profiles_keep_private moves the token
    // to that account, so nobody gets someone else's pushes.
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: "local" });
  }

  async function onRestore() {
    setBusy("restore");
    const ok = await restore();
    if (!previewing) logFunnel(ok ? "restore_ok" : "restore_none");
    await member.refresh();
    setBusy(null);
    Alert.alert("Danzo+", ok ? t("restored") : t("nothing"));
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.masthead}>
        <Text style={styles.mastName}>Danzo</Text>
        {previewing ? (
          <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("close")}>
            <Ionicons name="close" size={24} color={colors.ink} />
          </TouchableOpacity>
        ) : (
          <Text style={styles.mastContext}>{t("members")}</Text>
        )}
      </View>
      <ScrollView
        contentContainerStyle={styles.scroll}
        // If it ever doesn't fit, the bar shows there is more
        ref={scroll}
        onContentSizeChange={() => scroll.current?.flashScrollIndicators()}
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={[styles.head, compact && styles.headCompact]} accessibilityRole="header">
          {t(`${variant}_a`)}
          <Text style={styles.headItalic}>{t(`${variant}_b`)}</Text>
        </Text>
        <Text style={[styles.sub, styles.strong, compact && styles.subCompact]}>
          {variant === "in" ? t(both ? "bringBoth" : "bringOne") : t(both ? "joinBoth" : "joinOne")}
        </Text>
        <Text style={[styles.sub, compact && styles.subCompact]}>{t("own")}</Text>
        <Text style={styles.why}>{t("why")}</Text>
        {invited && ref ? (
          <TouchableOpacity style={styles.waitBox} onPress={() => router.push("/invite")} accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityHint={t("myInvites")}>
            <Text style={styles.waitText}>{t("waiting")}</Text>
            <Text style={styles.waitCount}>
              {[
                t("sentN", { n: Math.max(ref.shares, ref.pending + ref.counted) }),
                ref.pending > 0 ? t("signingN", { n: ref.pending }) : null,
                ref.counted > 0 ? t("joinedN", { n: ref.counted }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </TouchableOpacity>
        ) : null}
        {ref?.canUseCode ? (
          codeOpen ? (
            <ReferralCodeField light />
          ) : (
            <TouchableOpacity onPress={() => setCodeOpen(true)} style={styles.codeLink} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>{t("haveCode")}</Text>
            </TouchableOpacity>
          )
        ) : null}
      </ScrollView>

      <View style={styles.bottom}>
        <TouchableOpacity
          style={[styles.cta, compact && styles.btnCompact]}
          onPress={() => invite("paywall")}
          disabled={!!busy}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.ctaText}>
            {t(bring === "best_friend" ? "inviteBest" : bring === "coworker" ? "inviteCoworker" : "invite")}
          </Text>
        </TouchableOpacity>
        {checking ? (
          <View style={styles.checking}>
            <ActivityIndicator color={colors.ink} />
            <Text style={styles.checkingText}>{t("checking")}</Text>
          </View>
        ) : (
          <>
            {monthlyOnly ? (
              <TouchableOpacity style={[styles.payBtn, compact && styles.btnCompact]} onPress={() => onBuy(MONTHLY_SKU)} disabled={!!busy} activeOpacity={0.85} accessibilityRole="button">
                {busy === MONTHLY_SKU ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <Text style={styles.payText}>{month ? t("monthly", { price: month.price }) : t("monthlyNoPrice")}</Text>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.payBtn, compact && styles.btnCompact]} onPress={() => onBuy(PLUS_SKU)} disabled={!!busy} activeOpacity={0.85} accessibilityRole="button">
                {busy === PLUS_SKU ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <Text style={styles.payText}>{price ? t("weekly", { price }) : t("weeklyNoPrice")}</Text>
                )}
              </TouchableOpacity>
            )}
            {month && !monthlyOnly ? (
              <TouchableOpacity style={[styles.payBtn, compact && styles.btnCompact]} onPress={() => onBuy(MONTHLY_SKU)} disabled={!!busy} activeOpacity={0.85} accessibilityRole="button">
                {busy === MONTHLY_SKU ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <Text style={styles.payText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    {t(saving ? "monthlySave" : "monthly", { price: month.price })}
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}
            {saving ? <Text style={styles.saving}>{t("saving", { n: saving })}</Text> : null}
            {showWeb ? (
              <TouchableOpacity
                style={[styles.payBtn, compact && styles.btnCompact]}
                onPress={web.pay}
                disabled={!!busy || web.busy || web.waiting}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {web.busy || web.waiting ? (
                  <ActivityIndicator color={colors.ink} accessibilityLabel={t("webChecking")} />
                ) : (
                  <Text style={styles.payText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    {t("webPay", { price: web.plan.price! })}
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}
          </>
        )}
        <Text style={styles.includes}>{t("includes")}</Text>
        <Text style={styles.fine}>
          {monthlyOnly
            ? month ? t("fineMonth", { price: month.price }) : t("fineMonthNoPrice")
            : month ? t("fineBoth", { week: price, month: month.price }) : price ? t("fine", { price }) : t("fineNoPrice")}
        </Text>
        {showWeb ? <Text style={styles.fine}>{t("webFine")}</Text> : null}
        <View style={styles.links}>
          <TouchableOpacity onPress={onRestore} disabled={!!busy || checking} hitSlop={8}>
            {busy === "restore" ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.link}>{t("restore")}</Text>}
          </TouchableOpacity>
          <Text style={styles.dot}>·</Text>
          <TouchableOpacity onPress={() => router.push("/terms")} hitSlop={8}>
            <Text style={styles.link}>{t("terms")}</Text>
          </TouchableOpacity>
          <Text style={styles.dot}>·</Text>
          <TouchableOpacity onPress={() => router.push("/privacy")} hitSlop={8}>
            <Text style={styles.link}>{t("privacy")}</Text>
          </TouchableOpacity>
        </View>
        {!previewing && (
          <View style={styles.links}>
            <TouchableOpacity onPress={logOut} style={styles.accountBtn} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>{t("logout")}</Text>
            </TouchableOpacity>
            <Text style={styles.dot}>·</Text>
            <TouchableOpacity onPress={() => router.push("/account")} style={styles.accountBtn} hitSlop={8} accessibilityRole="button">
              <Text style={styles.link}>{t("account")}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      <CancelSheet
        visible={cancelSheet}
        bestFriend={bring === "best_friend"}
        onInvite={() => invite("cancel")}
        onClose={() => setCancelSheet(false)}
        onRestore={() => {
          setCancelSheet(false);
          onRestore();
        }}
        onRetry={() => {
          setCancelSheet(false);
          setTimeout(() => onBuy(lastPlan.current), 400);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  masthead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: spacing.xxl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  mastName: { color: colors.ink, fontFamily: type.serif, fontSize: 26 },
  mastContext: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: fonts.caption },
  scroll: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xl,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  head: {
    color: colors.ink,
    fontFamily: type.serif,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -0.5,
    marginTop: spacing.xxl,
  },
  headCompact: { fontSize: 29, lineHeight: 31, marginTop: spacing.sm },
  btnCompact: { minHeight: 44 },
  headItalic: { fontFamily: type.serifItalic },
  why: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, lineHeight: 17, marginTop: spacing.md },
  sub: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.body, marginTop: spacing.md, lineHeight: 23 },
  strong: { color: colors.ink, fontFamily: type.sansSemi },
  subCompact: { fontSize: fonts.small, lineHeight: 19, marginTop: spacing.sm },
  codeLink: { marginTop: spacing.md, alignSelf: "flex-start" },
  bottom: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
  },
  checking: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  checkingText: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.small },
  cta: {
    backgroundColor: colors.ink,
    minHeight: 52,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: colors.paper, fontFamily: type.sansSemi, fontSize: fonts.body },
  payBtn: {
    minHeight: 48,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  payText: { color: colors.ink, fontFamily: type.sansSemi, fontSize: fonts.body },
  saving: { color: colors.inkSecondary, fontFamily: type.sansMedium, fontSize: 12, lineHeight: 16, textAlign: "center", marginTop: 6 },
  includes: { color: colors.ink, fontFamily: type.sans, fontSize: 12, lineHeight: 16, textAlign: "center", marginTop: spacing.sm },
  waitBox: { borderWidth: 1, borderColor: colors.ink, borderRadius: radii.sm, padding: spacing.md, marginTop: spacing.md },
  waitText: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.small, lineHeight: 19 },
  waitCount: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: fonts.caption, marginTop: 4 },
  fine: { color: colors.inkSecondary, fontFamily: type.sans, fontSize: 11, lineHeight: 15, textAlign: "center", marginTop: spacing.sm },
  links: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm },
  accountBtn: { alignItems: "center", marginTop: spacing.xs, minHeight: 28, justifyContent: "center" },
  link: { color: colors.ink, fontFamily: type.sansMedium, fontSize: fonts.caption, textDecorationLine: "underline" },
  dot: { color: colors.inkSecondary, fontSize: fonts.caption },
});
