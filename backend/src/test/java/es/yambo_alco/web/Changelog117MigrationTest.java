package es.yambo_alco.web;

import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.database.Database;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Runs 117-admin-all-permissions.xml in isolation against a bare H2 (PostgreSQL mode)
 * database, like {@link Changelog115MigrationTest}.
 */
class Changelog117MigrationTest {

    private Connection connection;
    private Database database;

    @BeforeEach
    void setUp() throws Exception {
        String url = "jdbc:h2:mem:changelog117test_" + System.nanoTime() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        connection = DriverManager.getConnection(url, "sa", "");
        try (Statement st = connection.createStatement()) {
            st.execute("CREATE TABLE profile (id CHAR(8) PRIMARY KEY, name VARCHAR(64) NOT NULL UNIQUE)");
            st.execute("CREATE TABLE permission (id CHAR(8) PRIMARY KEY, resource VARCHAR(64) NOT NULL, "
                    + "action VARCHAR(16) NOT NULL, has_condition BOOLEAN NOT NULL DEFAULT FALSE)");
            st.execute("CREATE TABLE profile_permission (profile_id CHAR(8) NOT NULL, permission_id CHAR(8) NOT NULL, "
                    + "PRIMARY KEY (profile_id, permission_id))");
            st.execute("INSERT INTO permission (id, resource, action, has_condition) VALUES "
                    + "('PLEG_RD', 'LEGAL_PAGE', 'READ', FALSE), "
                    + "('PPR_CRT', 'PROJECT_ROLE', 'CREATE', FALSE), "
                    + "('PNOT_RD', 'NOTICE', 'READ', FALSE), "
                    + "('PORD_OWN', 'ORDER', 'READ', TRUE)");
        }
        database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
    }

    @AfterEach
    void tearDown() throws Exception {
        connection.close();
    }

    private void runChangelog() throws Exception {
        new Liquibase("db/changelog/changes/117-admin-all-permissions.xml",
                new ClassLoaderResourceAccessor(), database).update(new Contexts(), new LabelExpression());
    }

    private void exec(String sql) throws Exception {
        try (Statement st = connection.createStatement()) {
            st.execute(sql);
        }
    }

    private List<String> permissionsOf(String profileId) throws Exception {
        List<String> ids = new ArrayList<>();
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT TRIM(permission_id) FROM profile_permission "
                     + "WHERE profile_id = '" + profileId + "' ORDER BY permission_id")) {
            while (rs.next()) {
                ids.add(rs.getString(1));
            }
        }
        return ids;
    }

    @Test
    void grantsAdminEveryUnconditionalPermissionItLacks() throws Exception {
        exec("INSERT INTO profile (id, name) VALUES ('ADMIN', 'Administrator'), ('USER', 'Standard User')");
        exec("INSERT INTO profile_permission VALUES ('ADMIN', 'PNOT_RD'), ('USER', 'PNOT_RD')");

        runChangelog();

        assertEquals(List.of("PLEG_RD", "PNOT_RD", "PPR_CRT"), permissionsOf("ADMIN"));
        assertEquals(List.of("PNOT_RD"), permissionsOf("USER"), "other profiles stay untouched");
    }

    @Test
    void runsOnEveryUpdateSoNewPermissionsReachAdmin() throws Exception {
        exec("INSERT INTO profile (id, name) VALUES ('ADMIN', 'Administrator')");
        runChangelog();

        exec("INSERT INTO permission (id, resource, action, has_condition) VALUES ('PSUB_RD', 'SUBSIDY', 'READ', FALSE)");
        runChangelog();

        assertEquals(List.of("PLEG_RD", "PNOT_RD", "PPR_CRT", "PSUB_RD"), permissionsOf("ADMIN"));
    }

    @Test
    void doesNothingWhenThereIsNoAdminProfile() throws Exception {
        exec("INSERT INTO profile (id, name) VALUES ('USER', 'Standard User')");

        assertDoesNotThrow(this::runChangelog);

        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM profile_permission")) {
            rs.next();
            assertEquals(0, rs.getInt(1));
        }
    }
}
