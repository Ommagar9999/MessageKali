
package com.messagekali.controller;

import com.messagekali.model.MessageReaction;
import com.messagekali.repository.ChatMessageRepository;
import com.messagekali.repository.MessageReactionRepository;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Controller
public class ReactionController {

    private final MessageReactionRepository reactionRepository;
    private final ChatMessageRepository messageRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private static final Set<String> ALLOWED_EMOJIS =
        Set.of("👍", "❤️", "😂", "🔥", "😮", "😢");

    public ReactionController(
            MessageReactionRepository reactionRepository,
            ChatMessageRepository messageRepository,
            SimpMessagingTemplate messagingTemplate) {

        this.reactionRepository = reactionRepository;
        this.messageRepository = messageRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/reaction")
    public void react(Map<String, Object> request) {

        if (request == null) return;

        try {
            Long messageId = Long.valueOf(
                request.get("messageId").toString()
            );

            String clientId = request.get("clientId").toString();
            String emoji = request.get("emoji").toString();

            if (clientId.length() != 36 ||
                !ALLOWED_EMOJIS.contains(emoji)) {
                return;
            }

            if (!messageRepository.existsById(messageId)) {
                return;
            }

            var existing = reactionRepository
                .findByMessageIdAndClientId(messageId, clientId);

            if (existing.isPresent()) {
                MessageReaction reaction = existing.get();

                if (reaction.getEmoji().equals(emoji)) {
                    reactionRepository.delete(reaction);
                } else {
                    reaction.setEmoji(emoji);
                    reactionRepository.save(reaction);
                }
            } else {
                MessageReaction reaction = new MessageReaction();
                reaction.setMessageId(messageId);
                reaction.setClientId(clientId);
                reaction.setEmoji(emoji);

                reactionRepository.save(reaction);
            }

            List<MessageReaction> reactions =
                reactionRepository.findByMessageIdIn(
                    List.of(messageId)
                );

            Map<String, Long> counts = reactions.stream()
                .collect(Collectors.groupingBy(
                    MessageReaction::getEmoji,
                    Collectors.counting()
                ));

            messagingTemplate.convertAndSend(
                "/topic/reactions",
                Map.of(
                    "messageId", messageId,
                    "counts", counts
                )
            );

        } catch (Exception e) {
            System.err.println("Reaction error: " + e.getMessage());
        }
    }
}
