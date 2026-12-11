package com.messagekali.controller;

import com.cloudinary.Cloudinary;
import com.messagekali.model.CommunityPhoto;
import com.messagekali.model.PhotoRating;
import com.messagekali.repository.CommunityPhotoRepository;
import com.messagekali.repository.PhotoRatingRepository;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/photos")
@CrossOrigin(origins = "*")
public class PhotoController {

    private final Cloudinary cloudinary;
    private final CommunityPhotoRepository photoRepository;
    private final PhotoRatingRepository ratingRepository;

    private static final long MAX_SIZE = 5 * 1024 * 1024;

    private static final Set<String> ALLOWED_TYPES =
        Set.of("image/jpeg", "image/png", "image/webp");

    public PhotoController(
            Cloudinary cloudinary,
            CommunityPhotoRepository photoRepository,
            PhotoRatingRepository ratingRepository) {

        this.cloudinary = cloudinary;
        this.photoRepository = photoRepository;
        this.ratingRepository = ratingRepository;
    }

    public record PhotoResponse(
        Long id,
        String imageUrl,
        Object createdAt,
        double averageRating,
        long ratingCount
    ) {}

    @GetMapping
    public List<PhotoResponse> getPhotos() {

        return photoRepository.findAllByOrderByCreatedAtDesc()
            .stream()
            .map(photo -> {

                List<PhotoRating> ratings =
                    ratingRepository.findByPhotoId(photo.getId());

                double average = ratings.stream()
                    .mapToInt(PhotoRating::getRating)
                    .average()
                    .orElse(0.0);

                return new PhotoResponse(
                    photo.getId(),
                    photo.getImageUrl(),
                    photo.getCreatedAt(),
                    Math.round(average * 10.0) / 10.0,
                    ratings.size()
                );
            })
            .collect(Collectors.toList());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadPhoto(
            @RequestParam("file") MultipartFile file,
            @RequestParam("uploaderId") String uploaderId) {

        try {
            UUID.fromString(uploaderId);

        } catch (IllegalArgumentException e) {

            return ResponseEntity.badRequest()
                .body("Invalid uploader ID.");
        }

        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest()
                .body("Please select a photo.");
        }

        if (file.getSize() > MAX_SIZE) {
            return ResponseEntity.badRequest()
                .body("Maximum photo size is 5 MB.");
        }

        if (!ALLOWED_TYPES.contains(file.getContentType())) {
            return ResponseEntity.badRequest()
                .body("Only JPG, PNG and WEBP images are allowed.");
        }

        if (photoRepository.countByUploaderId(uploaderId) >= 5) {
            return ResponseEntity.badRequest()
                .body("You have reached the 5 photo limit.");
        }

        String stage = "CLOUDINARY_UPLOAD";

        try {

            // Step 1: Cloudinary upload
            Map<?, ?> result = cloudinary.uploader().upload(
                file.getBytes(),
                Map.of(
                    "folder", "messagekali/community",
                    "resource_type", "image"
                )
            );

            // Step 2: Check image URL
            stage = "IMAGE_URL";

            Object secureUrl = result.get("secure_url");

            if (secureUrl == null || secureUrl.toString().isBlank()) {
                throw new IllegalStateException(
                    "Cloudinary did not return secure_url."
                );
            }

            // Step 3: Database save
            stage = "DATABASE_SAVE";

            CommunityPhoto photo = new CommunityPhoto();
            photo.setImageUrl(secureUrl.toString());
            photo.setUploaderId(uploaderId);

            CommunityPhoto saved = photoRepository.save(photo);

            return ResponseEntity.ok(new PhotoResponse(
                saved.getId(),
                saved.getImageUrl(),
                saved.getCreatedAt(),
                0.0,
                0
            ));

        } catch (Exception e) {

            System.err.println("================================");
            System.err.println("PHOTO UPLOAD FAILED");
            System.err.println("FAILED STAGE: " + stage);
            System.err.println("ERROR TYPE: " +
                e.getClass().getName());
            System.err.println("ERROR MESSAGE: " +
                e.getMessage());

            Throwable cause = e.getCause();

            while (cause != null) {
                System.err.println("ROOT CAUSE TYPE: " +
                    cause.getClass().getName());
                System.err.println("ROOT CAUSE MESSAGE: " +
                    cause.getMessage());

                cause = cause.getCause();
            }

            e.printStackTrace();

            System.err.println("================================");

            Map<String, String> error = new HashMap<>();

            error.put("message", "Photo upload failed.");
            error.put("failedAt", stage);
            error.put("errorType", e.getClass().getSimpleName());

            return ResponseEntity.internalServerError()
                .body(error);
        }
    }
}
