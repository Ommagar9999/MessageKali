package com.messagekali.controller;

import com.messagekali.model.ChatMessage;
import com.messagekali.repository.ChatMessageRepository;
import org.springframework.web.bind.annotation.*;
import java.util.Collections;
import java.util.List;

@RestController
@RequestMapping("/api/messages")
@CrossOrigin(origins = "*")
public class ChatHistoryController {

    private final ChatMessageRepository repository;

    public ChatHistoryController(ChatMessageRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<ChatMessage> getMessages() {
        List<ChatMessage> messages = repository.findTop100ByOrderByIdDesc();
        Collections.reverse(messages);
        return messages;
    }
}
