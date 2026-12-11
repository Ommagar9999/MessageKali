
package com.messagekali.repository;

import com.messagekali.model.MessageReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MessageReactionRepository
        extends JpaRepository<MessageReaction, Long> {

    Optional<MessageReaction> findByMessageIdAndClientId(
        Long messageId,
        String clientId
    );

    List<MessageReaction> findByMessageIdIn(
        List<Long> messageIds
    );
}
