
package com.messagekali.model;

import jakarta.persistence.*;

@Entity
@Table(
    name = "photo_ratings",
    uniqueConstraints = @UniqueConstraint(
        columnNames = {"photo_id", "rater_id"}
    )
)
public class PhotoRating {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "photo_id", nullable = false)
    private Long photoId;

    @Column(name = "rater_id", nullable = false, length = 64)
    private String raterId;

    @Column(nullable = false)
    private Integer rating;

    public PhotoRating() {}

    public Long getId() {
        return id;
    }

    public Long getPhotoId() {
        return photoId;
    }

    public void setPhotoId(Long photoId) {
        this.photoId = photoId;
    }

    public String getRaterId() {
        return raterId;
    }

    public void setRaterId(String raterId) {
        this.raterId = raterId;
    }

    public Integer getRating() {
        return rating;
    }

    public void setRating(Integer rating) {
        this.rating = rating;
    }
}
