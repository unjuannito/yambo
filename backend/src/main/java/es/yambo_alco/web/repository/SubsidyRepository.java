package es.yambo_alco.web.repository;

import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SubsidyRepository extends JpaRepository<Subsidy, UUID> {

    List<Subsidy> findAllByOrderByAwardYearDescCreatedAtDescIdAsc();

    List<Subsidy> findByStatusOrderByAwardYearDescCreatedAtDescIdAsc(SubsidyStatus status);

    List<Subsidy> findByStatusAndAwardYearOrderByCreatedAtDescIdAsc(SubsidyStatus status, int awardYear);

    Optional<Subsidy> findByIdAndStatus(UUID id, SubsidyStatus status);

    Optional<Subsidy> findBySlugAndStatus(String slug, SubsidyStatus status);

    boolean existsBySlug(String slug);

    List<Subsidy> findBySlugIsNull(Sort sort);

    @Query("SELECT DISTINCT s FROM Subsidy s JOIN s.activities a WHERE s.status = :status AND a.activity.id IN :activityIds")
    List<Subsidy> findByStatusFundingActivities(@Param("status") SubsidyStatus status,
                                                @Param("activityIds") Collection<String> activityIds);
}
