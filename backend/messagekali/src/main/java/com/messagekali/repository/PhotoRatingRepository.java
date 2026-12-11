
package com.messagekali.repository;

import com.messagekali.model.PhotoRating;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PhotoRatingRepository
        extends JpaRepository<PhotoRating, Long> {

    Optional<PhotoRating> findByPhotoIdAndRaterId(
        Long photoId,
        String raterId
    );

    List<PhotoRating> findByPhotoId(Long photoId);
}
