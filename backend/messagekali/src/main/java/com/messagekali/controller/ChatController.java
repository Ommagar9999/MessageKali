package com.messagekali.controller;

import com.messagekali.model.ChatMessage;
import com.messagekali.repository.ChatMessageRepository;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

@Controller
public class ChatController {

    private final ChatMessageRepository repository;

    public ChatController(ChatMessageRepository repository) {
        this.repository = repository;
    }

    @MessageMapping("/chat")
    @SendTo("/topic/messages")
    public ChatMessage sendMessage(ChatMessage message) {
        if (message == null || message.getUsername() == null
                || message.getContent() == null) {
            return null;
        }

        String username = message.getUsername().trim();
        String content = message.getContent().trim();

        if (username.isEmpty() || username.length() > 40
                || content.isEmpty() || content.length() > 500) {
            return null;
        }

        return repository.save(new ChatMessage(username, content));
    }
}
