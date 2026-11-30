package es.yambo_alco.web.repository;

import es.yambo_alco.web.model.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, String>, JpaSpecificationExecutor<User> {

    @Query("SELECT u FROM User u WHERE LOWER(u.email) = LOWER(:email)")
    @EntityGraph(attributePaths = {"profiles", "profiles.permissions", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    Optional<User> findByEmail(@Param("email") String email);

    @Override
    @EntityGraph(attributePaths = {"profiles", "profiles.permissions", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    Optional<User> findById(@org.springframework.lang.NonNull String id);

    @Query("SELECT COUNT(u) > 0 FROM User u WHERE LOWER(u.email) = LOWER(:email)")
    boolean existsByEmail(@Param("email") String email);

    /** True only for real accounts: the email of someone added without one can still be invited. */
    @Query("SELECT COUNT(u) > 0 FROM User u WHERE LOWER(u.email) = LOWER(:email) AND u.hasAccount = true")
    boolean existsAccountByEmail(@Param("email") String email);

    /** A person added without an account whose email is already known: registering with it claims them. */
    @Query("SELECT u FROM User u WHERE LOWER(u.email) = LOWER(:email) AND u.hasAccount = false")
    @EntityGraph(attributePaths = {"profiles", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    Optional<User> findPendingAccountByEmail(@Param("email") String email);

    /** Staff = holders of a team role ("es equipo", issue #126) that is still enabled. */
    @EntityGraph(attributePaths = {"profiles", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    @Query("SELECT DISTINCT u FROM User u JOIN u.groupRoles gr WHERE gr.isTeam = true AND u.enabled = true")
    List<User> findStaff();

    @EntityGraph(attributePaths = {"profiles", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    @Query("SELECT DISTINCT u FROM User u JOIN u.groupRoles gr WHERE gr.isTeam = true AND u.enabled = true AND gr.projectGroup.project.id = :projectId")
    List<User> findStaffByProjectId(@Param("projectId") String projectId);

    /**
     * Staff shown on the public site: either added by hand or holding a team
     * role in an active project. Mirrors {@link User#isPublicStaff()}.
     */
    @EntityGraph(attributePaths = {"profiles", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    @Query("SELECT DISTINCT u FROM User u LEFT JOIN u.staff s LEFT JOIN u.groupRoles gr LEFT JOIN gr.projectGroup pg LEFT JOIN pg.project p "
            + "WHERE u.enabled = true AND (s.manual = true OR (gr.isTeam = true AND p.active = true))")
    List<User> findPublicStaff();

    @EntityGraph(attributePaths = {"profiles", "groupRoles", "groupRoles.projectGroup", "groupRoles.projectGroup.project", "staff"})
    @Query("SELECT DISTINCT u FROM User u JOIN u.groupRoles gr JOIN gr.projectGroup pg JOIN pg.project p "
            + "WHERE u.enabled = true AND p.id = :projectId AND p.active = true AND gr.isTeam = true")
    List<User> findPublicStaffByProjectId(@Param("projectId") String projectId);

    /** Every member that can receive a campaign: enabled, with an email. */
    @Query("SELECT u FROM User u WHERE u.enabled = true AND u.hasAccount = true AND u.email IS NOT NULL AND u.email <> ''")
    List<User> findEnabledWithEmail();

    /** Members of a project group (any role) that can receive a campaign. */
    @Query("SELECT DISTINCT u FROM User u JOIN u.groupRoles gr WHERE gr.projectGroup.id = :groupId AND u.enabled = true AND u.hasAccount = true AND u.email IS NOT NULL AND u.email <> ''")
    List<User> findGroupMembersWithEmail(@Param("groupId") String groupId);

    /** Members of a profile that can receive a campaign. */
    @Query("SELECT DISTINCT u FROM User u JOIN u.profiles p WHERE p.id = :profileId AND u.enabled = true AND u.hasAccount = true AND u.email IS NOT NULL AND u.email <> ''")
    List<User> findProfileMembersWithEmail(@Param("profileId") String profileId);

    /** Loads a set of users by id (USERS audience); missing ids are skipped. */
    List<User> findByIdIn(Iterable<String> ids);

    /** Real, active member accounts — who a broadcast (e.g. a new notice) should reach. */
    List<User> findByEnabledTrueAndHasAccountTrueAndSystemFalse();
}
