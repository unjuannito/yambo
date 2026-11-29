package es.yambo_alco.web.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;
import org.hibernate.annotations.CreationTimestamp;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Reusable logo shown next to subsidies. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "subsidy_logo", schema = "public")
public class SubsidyLogo {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, columnDefinition = "UUID")
    private UUID id;

    @Column(nullable = false, length = 160)
    private String alt;

    /** Relative URL of the uploaded image ("/uploads/..."). */
    @Column(name = "image_url", length = 500)
    private String imageUrl;

    /** Image stored in the database before logos used the uploads; emptied once copied to a file. */
    @ToString.Exclude
    @Column(name = "image")
    private byte[] legacyImage;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;
}
