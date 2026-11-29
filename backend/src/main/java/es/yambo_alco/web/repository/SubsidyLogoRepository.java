package es.yambo_alco.web.repository;

import es.yambo_alco.web.model.SubsidyLogo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface SubsidyLogoRepository extends JpaRepository<SubsidyLogo, UUID> {

    /** Logo without its legacy image bytes, for listings. */
    interface LogoSummary {
        UUID getId();

        String getAlt();

        String getImageUrl();
    }

    List<LogoSummary> findAllByOrderByCreatedAtDescIdAsc();

    List<LogoSummary> findByIdIn(Collection<UUID> ids);

    long countByIdIn(Collection<UUID> ids);

    List<SubsidyLogo> findByImageUrlIsNull();
}
