import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Avatar } from "../../components/NexusUI";
import { useNexus, type DirectConversation, type DirectMessage, type Player } from "../../context/NexusContext";
import { theme } from "../../constants/theme";

function formatTime(value?: string) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export default function MessagesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { conversationId: routeConversationId } = useLocalSearchParams<{ conversationId?: string }>();
  const conversationId = typeof routeConversationId === "string" ? routeConversationId : null;
  const {
    players,
    conversations,
    conversationsLoading,
    openConversation,
    openConversationFor,
    sendMessage,
    retryMessage,
    sessionToken,
    account,
  } = useNexus();
  const [draft, setDraft] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const messagesRef = useRef<ScrollViewInstance>(null);
  const compact = width < 760;
  const sidebarWidth = Math.min(360, Math.max(280, width * 0.34));
  const conversation = conversations.find((item) => item.id === conversationId);
  const selectedPlayer = players.find((player) => player.id === conversation?.participantId)
    ?? players.find((player) => player.id === conversationId);
  const selectedHandle = selectedPlayer?.username ?? conversation?.participantHandle;
  const selectedAvatar = selectedPlayer?.avatar ?? conversation?.participantAvatar;
  const showThread = Boolean(conversationId && (!compact || selectedHandle));

  const contacts = useMemo(() => players.map((player) => ({
    player,
    conversation: conversations.find((item) =>
      item.participantId === player.id || (!sessionToken && item.id === player.id)),
  })).sort((left, right) => {
    const leftTime = left.conversation?.lastMessageAt ?? "";
    const rightTime = right.conversation?.lastMessageAt ?? "";
    if (leftTime !== rightTime) return rightTime.localeCompare(leftTime);
    if (left.conversation && !right.conversation) return -1;
    if (!left.conversation && right.conversation) return 1;
    return left.player.username.localeCompare(right.player.username);
  }), [players, conversations, sessionToken]);

  useFocusEffect(useCallback(() => {
    if (!conversationId) {
      openConversation(null);
      return () => openConversation(null);
    }
    if (!sessionToken || conversation) openConversation(conversationId);
    else openConversation(null);
    return () => openConversation(null);
  }, [conversationId, sessionToken, Boolean(conversation), openConversation]));

  useEffect(() => {
    messagesRef.current?.scrollToEnd({ animated: true });
  }, [conversation?.messages.length]);

  async function selectPlayer(player: Player) {
    setErrorMessage("");
    try {
      const id = await openConversationFor(player.id);
      router.push({ pathname: "/messages", params: { conversationId: id } });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Impossible d’ouvrir cette conversation.");
    }
  }

  function submit() {
    if (!conversationId || !draft.trim()) return;
    const text = draft;
    setDraft("");
    setErrorMessage("");
    void sendMessage(conversationId, text).catch((error: unknown) => {
      setErrorMessage(error instanceof Error ? error.message : "Le message n’a pas été envoyé.");
    });
  }

  async function retry(conversationIdValue: string, clientMessageId: string) {
    setErrorMessage("");
    try {
      await retryMessage(conversationIdValue, clientMessageId);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Impossible de réessayer l’envoi.");
    }
  }

  function handleKeyPress(event: Parameters<NonNullable<React.ComponentProps<typeof TextInput>["onKeyPress"]>>[0]) {
    const keyEvent = event.nativeEvent as typeof event.nativeEvent & { shiftKey?: boolean };
    if (Platform.OS === "web" && keyEvent.key === "Enter" && !keyEvent.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  function appendEmoji() {
    setDraft((current) => `${current}${current ? " " : ""}😊`);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.layout}>
        {(!compact || !showThread) ? (
          <View style={[styles.sidebar, compact ? styles.sidebarCompact : { width: sidebarWidth }]}>
            <View style={styles.sidebarHeader}>
              <View style={styles.sidebarTitleRow}>
                <Text style={styles.sidebarTitle}>Messages</Text>
                <Ionicons name="create-outline" size={20} color={theme.text} />
              </View>
              <Text style={styles.sidebarSubtitle}>
                {sessionToken ? "Discussions privées" : "Conversations locales"}
              </Text>
            </View>
            {errorMessage && !selectedHandle ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
            <ScrollView
              style={styles.contactList}
              contentContainerStyle={styles.contactListContent}
              showsVerticalScrollIndicator={false}
            >
              {contacts.map(({ player, conversation: item }) => {
                const latest = item?.messages[item.messages.length - 1];
                const preview = item?.lastMessage ?? latest?.text;
                const previewSenderId = item?.lastSenderId ?? latest?.actorId;
                const selected = conversationId === item?.id
                  || (!item && conversationId === player.id);
                return (
                  <Pressable
                    key={player.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => void selectPlayer(player)}
                    style={[styles.contact, selected && styles.selectedContact]}
                  >
                    <View style={styles.contactAvatar}>
                      <Avatar uri={player.avatar} size={48} />
                      {player.online ? <View style={styles.onlineDot} /> : null}
                    </View>
                    <View style={styles.contactCopy}>
                      <View style={styles.contactTitleRow}>
                        <Text numberOfLines={1} style={styles.contactName}>@{player.username}</Text>
                        <Text style={styles.contactTime}>
                          {formatTime(item?.lastMessageAt ?? latest?.createdAt)}
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={[styles.preview, (item?.unreadCount ?? 0) > 0 && styles.unreadPreview]}>
                        {preview
                          ? `${previewSenderId === account?.id || latest?.outgoing ? "Vous : " : ""}${preview}`
                          : "Démarrer une conversation"}
                      </Text>
                    </View>
                    {(item?.unreadCount ?? 0) > 0 ? <View style={styles.unreadDot} /> : null}
                  </Pressable>
                );
              })}
              {contacts.length === 0 && conversationsLoading ? (
                <Text style={styles.listHint}>Chargement des conversations…</Text>
              ) : null}
              {contacts.length === 0 && !conversationsLoading ? (
                <Text style={styles.listHint}>Aucun joueur disponible.</Text>
              ) : null}
            </ScrollView>
          </View>
        ) : null}

        {(!compact || showThread) ? (
          <View style={styles.thread}>
            {selectedHandle ? (
              <>
                <View style={styles.threadHeader}>
                  {compact ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retour aux conversations"
                      onPress={() => router.replace("/messages")}
                      style={styles.backButton}
                    >
                      <Ionicons name="arrow-back" size={19} color={theme.text} />
                    </Pressable>
                  ) : null}
                  {selectedAvatar ? <Avatar uri={selectedAvatar} size={44} /> : null}
                  <View style={styles.threadIdentity}>
                    <Text style={styles.threadName}>@{selectedHandle}</Text>
                    <Text style={styles.threadStatus}>
                      {(selectedPlayer?.online ?? conversation?.participantOnline)
                        ? "En ligne"
                        : "Hors ligne"}
                    </Text>
                  </View>
                  <View style={styles.threadActions}>
                    <Ionicons name="information-circle-outline" size={21} color={theme.muted} />
                  </View>
                </View>

                {errorMessage ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                ) : null}

                <ScrollView
                  ref={messagesRef}
                  style={styles.messageScroll}
                  contentContainerStyle={styles.messageList}
                  keyboardShouldPersistTaps="handled"
                >
                  {(conversation?.messages ?? []).map((message, index, list) => (
                    <MessageBubble
                      key={message.clientMessageId || message.id}
                      message={message}
                      previous={list[index - 1]}
                      onRetry={() => void retry(conversationId!, message.clientMessageId)}
                    />
                  ))}
                  {!conversation?.messages.length ? (
                    <View style={styles.threadEmpty}>
                      <Text style={styles.threadEmptyTitle}>Votre conversation commence ici</Text>
                      <Text style={styles.threadEmptyText}>Envoyez un message à @{selectedHandle}.</Text>
                    </View>
                  ) : null}
                </ScrollView>

                <View style={styles.composerRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ajouter un emoji"
                    onPress={appendEmoji}
                    style={styles.emojiButton}
                  >
                    <Ionicons name="happy-outline" size={21} color={theme.muted} />
                  </Pressable>
                  <TextInput
                    accessibilityLabel="Votre message"
                    value={draft}
                    onChangeText={setDraft}
                    onSubmitEditing={Platform.OS === "web" ? undefined : submit}
                    onKeyPress={handleKeyPress}
                    placeholder="Écrire un message..."
                    placeholderTextColor={theme.muted}
                    returnKeyType="send"
                    submitBehavior="submit"
                    multiline
                    maxLength={2000}
                    style={styles.composerInput}
                  />
                  {draft.trim() ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Envoyer"
                      onPress={submit}
                      style={styles.sendButton}
                    >
                      <Text style={styles.sendText}>Envoyer</Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : (
              <View style={styles.threadEmpty}>
                <Ionicons name="paper-plane-outline" size={34} color={theme.muted} />
                <Text style={styles.threadEmptyTitle}>
                  {conversationId && conversationsLoading ? "Chargement de la conversation…" : "Vos messages"}
                </Text>
                <Text style={styles.threadEmptyText}>Choisissez une conversation ou un joueur.</Text>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function MessageBubble({
  message,
  previous,
  onRetry,
}: {
  message: DirectMessage;
  previous?: DirectMessage;
  onRetry: () => void;
}) {
  const showTime = !previous
    || previous.outgoing !== message.outgoing
    || Math.abs(new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime()) > 5 * 60_000;
  const outgoing = message.outgoing;

  return (
    <View style={[styles.messageGroup, outgoing ? styles.outgoingGroup : styles.incomingGroup]}>
      {showTime ? <Text style={styles.messageTime}>{formatTime(message.createdAt)}</Text> : null}
      <View style={[styles.bubble, outgoing ? styles.outgoingBubble : styles.incomingBubble, message.status === "pending" && styles.pendingBubble]}>
        <Text style={styles.bubbleText}>{message.text}</Text>
        {outgoing && message.status !== "sent" ? (
          <View style={styles.deliveryStatus}>
            <Text style={styles.deliveryText}>
              {message.status === "pending" ? "Envoi…" : "Échec de l’envoi"}
            </Text>
            {message.status === "failed" ? (
              <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            ) : null}
          </View>
        ) : outgoing && message.readAt ? (
          <Text style={styles.deliveryText}>Lu</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: theme.background },
  layout: { flex: 1, minHeight: 0, flexDirection: "row", alignSelf: "center", width: "100%", maxWidth: 1180 },
  sidebar: { flexShrink: 0, minWidth: 280, maxWidth: 360, borderRightWidth: 1, borderRightColor: theme.border },
  sidebarCompact: { flex: 1, width: "100%", minWidth: 0, maxWidth: undefined, borderRightWidth: 0 },
  sidebarHeader: { minHeight: 76, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 20 },
  sidebarTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sidebarTitle: { color: theme.text, fontSize: 18, fontWeight: "700" },
  sidebarSubtitle: { color: theme.muted, fontSize: 10, marginTop: 4 },
  contactList: { flex: 1, minHeight: 0 },
  contactListContent: { paddingVertical: 6 },
  contact: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  selectedContact: { backgroundColor: "#ffffff0d" },
  contactAvatar: { position: "relative" },
  onlineDot: { position: "absolute", right: 1, bottom: 1, width: 11, height: 11, borderWidth: 2, borderColor: theme.background, borderRadius: 6, backgroundColor: "#42c981" },
  contactCopy: { flex: 1, minWidth: 0, gap: 6 },
  contactTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  contactName: { flex: 1, color: theme.text, fontSize: 11, fontWeight: "700" },
  contactTime: { color: theme.muted, fontSize: 9 },
  preview: { color: theme.muted, fontSize: 10 },
  unreadPreview: { color: theme.text, fontWeight: "600" },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#4b9bff" },
  listHint: { color: theme.muted, fontSize: 10, paddingHorizontal: 18, paddingVertical: 16 },
  thread: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: theme.background },
  threadHeader: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: theme.border, paddingHorizontal: 18 },
  backButton: { width: 34, height: 38, alignItems: "center", justifyContent: "center" },
  threadIdentity: { flex: 1, gap: 4 },
  threadName: { color: theme.text, fontSize: 12, fontWeight: "700" },
  threadStatus: { color: theme.muted, fontSize: 9 },
  threadActions: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  messageScroll: { flex: 1, minHeight: 0 },
  messageList: { flexGrow: 1, justifyContent: "flex-end", gap: 5, paddingHorizontal: 20, paddingVertical: 18 },
  messageGroup: { maxWidth: "76%", gap: 4, marginTop: 5 },
  outgoingGroup: { alignSelf: "flex-end", alignItems: "flex-end" },
  incomingGroup: { alignSelf: "flex-start", alignItems: "flex-start" },
  messageTime: { color: theme.muted, fontSize: 8, paddingHorizontal: 4 },
  bubble: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 },
  incomingBubble: { borderBottomLeftRadius: 5, backgroundColor: "#272a30" },
  outgoingBubble: { borderBottomRightRadius: 5, backgroundColor: "#5441a8" },
  pendingBubble: { opacity: 0.68 },
  bubbleText: { color: theme.text, fontSize: 12, lineHeight: 18 },
  deliveryStatus: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 5 },
  deliveryText: { color: "#d0c8ee", fontSize: 8, alignSelf: "flex-end" },
  retryText: { color: "#ffffff", fontSize: 9, fontWeight: "700", textDecorationLine: "underline" },
  threadEmpty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 20 },
  threadEmptyTitle: { color: theme.text, fontSize: 13, fontWeight: "700", textAlign: "center" },
  threadEmptyText: { color: theme.muted, fontSize: 10, textAlign: "center" },
  errorBanner: { borderBottomWidth: 1, borderBottomColor: "#59383c", backgroundColor: "#321f24", paddingHorizontal: 16, paddingVertical: 8 },
  errorText: { color: "#ffc5cb", fontSize: 10 },
  composerRow: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#383b44", borderRadius: 28, marginHorizontal: 16, marginBottom: 14, paddingHorizontal: 9, paddingVertical: 5 },
  emojiButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  composerInput: { flex: 1, minHeight: 38, maxHeight: 100, color: theme.text, fontSize: 11, paddingHorizontal: 5, paddingVertical: 8 },
  sendButton: { minHeight: 34, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: "#5140a0", paddingHorizontal: 13 },
  sendText: { color: theme.white, fontSize: 10, fontWeight: "700" },
});
