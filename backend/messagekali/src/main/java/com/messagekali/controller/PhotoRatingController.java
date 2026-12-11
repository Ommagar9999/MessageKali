
package com.messagekali.controller;

import com.messagekali.model.CommunityPhoto;
import com.messagekali.model.PhotoRating;
import com.messagekali.repository.CommunityPhotoRepository;
import com.messagekali.repository.PhotoRatingRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/photos")
@CrossOrigin(origins = "*")
public class PhotoRatingController {

    private final CommunityPhotoRepository photoRepository;
    private final PhotoRatingRepository ratingRepository;

    public PhotoRatingController(
            CommunityPhotoRepository photoRepository,
            PhotoRatingRepository ratingRepository) {
        this.photoRepository = photoRepository;
        this.ratingRepository = ratingRepository;
    }

    @PutMapping("/{photoId}/rating")
    public ResponseEntity<?> ratePhoto(
            @PathVariable Long photoId,
            @RequestParam String raterId,
            @RequestParam Integer rating) {

        try {
            UUID.fromString(raterId);

            if (rating == null || rating < 1 || rating > 10) {
                return ResponseEntity.badRequest()
                    .body("Rating must be between 1 and 10.");
            }

            if (!photoRepository.existsById(photoId)) {
                return ResponseEntity.notFound().build();
            }

            PhotoRating photoRating = ratingRepository
                .findByPhotoIdAndRaterId(photoId, raterId)
                .orElseGet(PhotoRating::new);

            photoRating.setPhotoId(photoId);
            photoRating.setRaterId(raterId);
            photoRating.setRating(rating);

            ratingRepository.save(photoRating);

            Double average = ratingRepository
                .findByPhotoId(photoId)
                .stream()
                .mapToInt(PhotoRating::getRating)
                .average()
                .orElse(0.0);

            long totalRatings = ratingRepository
                .findByPhotoId(photoId).size();

            return ResponseEntity.ok(Map.of(
                "averageRating", Math.round(average * 10.0) / 10.0,
                "ratingCount", totalRatings
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                .body("Invalid rater ID.");
        }
    }
}
