
package com.messagekali.controller;

import com.messagekali.model.MessageReaction;
import com.messagekali.repository.ChatMessageRepository;
import com.messagekali.repository.MessageReactionRepository;

import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reactions")
@CrossOrigin(origins = "*")
public class ReactionHistoryController {

    private final ChatMessageRepository messageRepository;
    private final MessageReactionRepository reactionRepository;

    public ReactionHistoryController(
            ChatMessageRepository messageRepository,
            MessageReactionRepository reactionRepository) {
        this.messageRepository = messageRepository;
        this.reactionRepository = reactionRepository;
    }

    @GetMapping
    public Map<Long, Map<String, Long>> getReactions() {

        List<Long> messageIds =
            messageRepository.findTop100ByOrderByIdDesc()
                .stream()
                .map(message -> message.getId())
                .toList();

        if (messageIds.isEmpty()) {
            return Collections.emptyMap();
        }

        List<MessageReaction> reactions =
            reactionRepository.findByMessageIdIn(messageIds);

        return reactions.stream().collect(
            Collectors.groupingBy(
                MessageReaction::getMessageId,
                Collectors.groupingBy(
                    MessageReaction::getEmoji,
                    Collectors.counting()
                )
            )
        );
    }
}
