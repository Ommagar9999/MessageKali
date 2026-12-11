
package com.messagekali.repository;

import com.messagekali.model.CommunityPhoto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommunityPhotoRepository
        extends JpaRepository<CommunityPhoto, Long> {

    long countByUploaderId(String uploaderId);

    List<CommunityPhoto> findAllByOrderByCreatedAtDesc();
}
