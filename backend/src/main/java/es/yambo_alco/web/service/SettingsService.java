package es.yambo_alco.web.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import es.yambo_alco.web.model.Settings;
import es.yambo_alco.web.repository.SettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SettingsService {

    private static final ObjectMapper EMAIL_JSON = new ObjectMapper();
    private static final Set<String> EMAIL_FIELDS = Set.of("headerTitle", "headerColor", "emailDate");

    public Map<String, String> getEmailVariables(String templateKey) {
        String json = getSettingValue("emails.variables." + templateKey, "{}");
        if (json == null || json.isBlank()) return Map.of();
        try {
            return EMAIL_JSON.readValue(json, new TypeReference<Map<String, String>>() {});
        } catch (IOException exception) {
            throw new IllegalStateException("Invalid email variable settings", exception);
        }
    }

    @Transactional
    @CacheEvict(value = "settings", allEntries = true)
    public void saveEmailVariables(String templateKey, Map<String, String> variables) {
        Map<String, String> clean = validateEmailVariables(variables);
        try {
            upsertSetting("emails.variables." + templateKey, EMAIL_JSON.writeValueAsString(clean));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException(exception);
        }
    }

    public static Map<String, String> validateEmailVariables(Map<String, String> variables) {
        Map<String, String> clean = new LinkedHashMap<>();
        variables.forEach((key, value) -> {
            if (!EMAIL_FIELDS.contains(key)) throw new BadRequestException("Variable de correo no editable: " + key);
            if (value == null || value.isBlank()) return;
            if (value.length() > 200) throw new BadRequestException("El valor de " + key + " no puede superar 200 caracteres");
            if (key.equals("headerColor") && !value.matches("#[0-9a-fA-F]{6}")) {
                throw new BadRequestException("El color debe tener el formato #RRGGBB");
            }
            if (key.equals("emailDate")) {
                try {
                    java.time.LocalDateTime.parse(value.strip(), java.time.format.DateTimeFormatter
                            .ofPattern("dd/MM/uuuu HH:mm").withResolverStyle(java.time.format.ResolverStyle.STRICT));
                } catch (java.time.format.DateTimeParseException exception) {
                    throw new BadRequestException("Selecciona una fecha y hora válidas para la cabecera");
                }
            }
            clean.put(key, value.strip());
        });
        return clean;
    }

    private static final String ISSUE_CREATION_WINDOW_DAYS_KEY = "issues.creation_window_days";
    private static final int DEFAULT_ISSUE_CREATION_WINDOW_DAYS = 30;

    private final SettingsRepository settingsRepository;

    @Cacheable(value = "settings", key = "'all'")
    public List<Settings> getAllSettings() {
        return settingsRepository.findAll();
    }

    @Cacheable(value = "settings", key = "#category")
    public List<Settings> getSettingsByCategory(String category) {
        return settingsRepository.findByCategory(category);
    }

    @Cacheable(value = "settings", key = "#key")
    public Settings getSettingByKey(@NonNull String key) {
        return settingsRepository.findByKey(key)
                .orElseThrow(() -> new ResourceNotFoundException("Setting not found with key: " + key));
    }

    @Cacheable(value = "settings", key = "#key + '_opt'")
    public Optional<Settings> findSettingByKey(@NonNull String key) {
        return settingsRepository.findByKey(key);
    }

    @Cacheable(value = "settings", key = "#key + '_val'")
    public String getSettingValue(@NonNull String key, String defaultValue) {
        return settingsRepository.findByKey(key)
                .map(Settings::getValue)
                .orElse(defaultValue);
    }

    @CacheEvict(value = "settings", allEntries = true)
    public Settings createSetting(@NonNull String key, String value, String description, String category) {
        if (settingsRepository.findByKey(key).isPresent()) {
            throw new BadRequestException("Setting with key '" + key + "' already exists");
        }

        Settings setting = Settings.builder()
                .key(key)
                .value(value)
                .description(description)
                .category(category)
                .build();

        return settingsRepository.save(setting);
    }

    @CacheEvict(value = "settings", allEntries = true)
    public Settings updateSetting(@NonNull String key, String value, String description, String category) {
        Settings setting = settingsRepository.findByKey(key)
                .orElseThrow(() -> new ResourceNotFoundException("Setting not found with key: " + key));

        if (value != null) {
            setting.setValue(value);
        }
        if (description != null) {
            setting.setDescription(description);
        }
        if (category != null) {
            setting.setCategory(category);
        }

        return settingsRepository.save(setting);
    }

    @CacheEvict(value = "settings", allEntries = true)
    public Settings upsertSetting(@NonNull String key, String value) {
        return settingsRepository.findByKey(key)
                .map(setting -> {
                    setting.setValue(value);
                    return settingsRepository.save(setting);
                })
                .orElseGet(() -> {
                    Settings setting = Settings.builder()
                            .key(key)
                            .value(value)
                            .build();
                    return settingsRepository.save(setting);
                });
    }

    /**
     * Upsert que garantiza un valor de {@code category}. Se usa para las
     * categorías que el frontend lee a través de {@code getSettingsByCategory}
     * (p. ej. "appearance"): el /bulk genérico crea la fila sin categoría y el
     * endpoint público no la encontraría.
     */
    @CacheEvict(value = "settings", allEntries = true)
    public Settings upsertCategorizedSetting(@NonNull String key, String value, @NonNull String category) {
        return settingsRepository.findByKey(key)
                .map(setting -> {
                    setting.setValue(value);
                    setting.setCategory(category);
                    return settingsRepository.save(setting);
                })
                .orElseGet(() -> {
                    Settings setting = Settings.builder()
                            .key(key)
                            .value(value)
                            .category(category)
                            .build();
                    return settingsRepository.save(setting);
                });
    }

    @CacheEvict(value = "settings", allEntries = true)
    public void deleteSetting(@NonNull String key) {
        Settings setting = settingsRepository.findByKey(key)
                .orElseThrow(() -> new ResourceNotFoundException("Setting not found with key: " + key));
        settingsRepository.delete(setting);
    }

    public String getDomain() {
        return getSettingValue("app.domain", "http://localhost");
    }

    public void setDomain(@NonNull String domain) {
        Optional<Settings> existing = findSettingByKey("app.domain");
        if (existing.isPresent()) {
            updateSetting("app.domain", domain, null, null);
        } else {
            createSetting("app.domain", domain, "Dominio de la aplicación para enlaces en correos", "app");
        }
    }

    public String getIban() {
        return getSettingValue("bank.iban", "");
    }

    public void setIban(@NonNull String iban) {
        Optional<Settings> existing = findSettingByKey("bank.iban");
        if (existing.isPresent()) {
            updateSetting("bank.iban", iban, null, null);
        } else {
            createSetting("bank.iban", iban, "IBAN de la cuenta bancaria de la asociación", "bank");
        }
    }

    public String getOrganizationLegalName() {
        return getSettingValue("organization.legal_name", "Yambo ALCO");
    }

    public void setOrganizationLegalName(@NonNull String legalName) {
        Optional<Settings> existing = findSettingByKey("organization.legal_name");
        if (existing.isPresent()) {
            updateSetting("organization.legal_name", legalName, null, null);
        } else {
            createSetting("organization.legal_name", legalName, "Nombre legal de la organización", "organization");
        }
    }

    public String getOrganizationName() {
        return getSettingValue("organization.name", "Yambo");
    }

    public void setOrganizationName(@NonNull String name) {
        Optional<Settings> existing = findSettingByKey("organization.name");
        if (existing.isPresent()) {
            updateSetting("organization.name", name, null, null);
        } else {
            createSetting("organization.name", name, "Nombre corto de la organización (usado en correos)", "organization");
        }
    }

    public String getEmailHost() {
        return getSettingValue("email.host", "");
    }

    public void setEmailHost(@NonNull String host) {
        Optional<Settings> existing = findSettingByKey("email.host");
        if (existing.isPresent()) {
            updateSetting("email.host", host, null, null);
        } else {
            createSetting("email.host", host, "Servidor SMTP para envío de correos", "email");
        }
    }

    public String getEmailPort() {
        return getSettingValue("email.port", "587");
    }

    public void setEmailPort(@NonNull String port) {
        Optional<Settings> existing = findSettingByKey("email.port");
        if (existing.isPresent()) {
            updateSetting("email.port", port, null, null);
        } else {
            createSetting("email.port", port, "Puerto SMTP", "email");
        }
    }

    public String getEmailUsername() {
        return getSettingValue("email.username", "");
    }

    public void setEmailUsername(@NonNull String username) {
        Optional<Settings> existing = findSettingByKey("email.username");
        if (existing.isPresent()) {
            updateSetting("email.username", username, null, null);
        } else {
            createSetting("email.username", username, "Usuario SMTP", "email");
        }
    }

    public String getEmailPassword() {
        return getSettingValue("email.password", "");
    }

    public void setEmailPassword(@NonNull String password) {
        Optional<Settings> existing = findSettingByKey("email.password");
        if (existing.isPresent()) {
            updateSetting("email.password", password, null, null);
        } else {
            createSetting("email.password", password, "Contraseña SMTP", "email");
        }
    }

    public String getEmailFrom() {
        return getSettingValue("email.from", "");
    }

    public void setEmailFrom(@NonNull String from) {
        Optional<Settings> existing = findSettingByKey("email.from");
        if (existing.isPresent()) {
            updateSetting("email.from", from, null, null);
        } else {
            createSetting("email.from", from, "Dirección de correo del remitente", "email");
        }
    }

    public String getEmailFromName() {
        return getSettingValue("email.from.name", "Yambo");
    }

    public void setEmailFromName(@NonNull String fromName) {
        Optional<Settings> existing = findSettingByKey("email.from.name");
        if (existing.isPresent()) {
            updateSetting("email.from.name", fromName, null, null);
        } else {
            createSetting("email.from.name", fromName, "Nombre del remitente de correos", "email");
        }
    }

    public boolean getEmailSmtpAuth() {
        return Boolean.parseBoolean(getSettingValue("email.smtp.auth", "true"));
    }

    public void setEmailSmtpAuth(boolean auth) {
        Optional<Settings> existing = findSettingByKey("email.smtp.auth");
        String value = String.valueOf(auth);
        if (existing.isPresent()) {
            updateSetting("email.smtp.auth", value, null, null);
        } else {
            createSetting("email.smtp.auth", value, "Habilitar autenticación SMTP", "email");
        }
    }

    public boolean getEmailSmtpStartTlsEnable() {
        return Boolean.parseBoolean(getSettingValue("email.smtp.starttls.enable", "true"));
    }

    public void setEmailSmtpStartTlsEnable(boolean enable) {
        Optional<Settings> existing = findSettingByKey("email.smtp.starttls.enable");
        String value = String.valueOf(enable);
        if (existing.isPresent()) {
            updateSetting("email.smtp.starttls.enable", value, null, null);
        } else {
            createSetting("email.smtp.starttls.enable", value, "Habilitar STARTTLS para conexión segura", "email");
        }
    }

    public boolean getEmailSmtpStartTlsRequired() {
        return Boolean.parseBoolean(getSettingValue("email.smtp.starttls.required", "true"));
    }

    public void setEmailSmtpStartTlsRequired(boolean required) {
        Optional<Settings> existing = findSettingByKey("email.smtp.starttls.required");
        String value = String.valueOf(required);
        if (existing.isPresent()) {
            updateSetting("email.smtp.starttls.required", value, null, null);
        } else {
            createSetting("email.smtp.starttls.required", value, "Requerir STARTTLS", "email");
        }
    }

    public int getEmailSmtpConnectionTimeout() {
        return Integer.parseInt(getSettingValue("email.smtp.connectiontimeout", "5000"));
    }

    public void setEmailSmtpConnectionTimeout(int timeout) {
        Optional<Settings> existing = findSettingByKey("email.smtp.connectiontimeout");
        String value = String.valueOf(timeout);
        if (existing.isPresent()) {
            updateSetting("email.smtp.connectiontimeout", value, null, null);
        } else {
            createSetting("email.smtp.connectiontimeout", value, "Tiempo máximo de conexión SMTP en milisegundos",
                    "email");
        }
    }

    public int getEmailSmtpTimeout() {
        return Integer.parseInt(getSettingValue("email.smtp.timeout", "5000"));
    }

    public void setEmailSmtpTimeout(int timeout) {
        Optional<Settings> existing = findSettingByKey("email.smtp.timeout");
        String value = String.valueOf(timeout);
        if (existing.isPresent()) {
            updateSetting("email.smtp.timeout", value, null, null);
        } else {
            createSetting("email.smtp.timeout", value, "Tiempo máximo de espera SMTP en milisegundos", "email");
        }
    }

    public int getEmailSmtpWriteTimeout() {
        return Integer.parseInt(getSettingValue("email.smtp.writetimeout", "5000"));
    }

    public void setEmailSmtpWriteTimeout(int timeout) {
        Optional<Settings> existing = findSettingByKey("email.smtp.writetimeout");
        String value = String.valueOf(timeout);
        if (existing.isPresent()) {
            updateSetting("email.smtp.writetimeout", value, null, null);
        } else {
            createSetting("email.smtp.writetimeout", value, "Tiempo máximo de escritura SMTP en milisegundos", "email");
        }
    }

    public int getIssueCreationWindowDays() {
        String value = getSettingValue(ISSUE_CREATION_WINDOW_DAYS_KEY,
                String.valueOf(DEFAULT_ISSUE_CREATION_WINDOW_DAYS));
        try {
            int days = Integer.parseInt(value);
            if (days < 0) {
                return DEFAULT_ISSUE_CREATION_WINDOW_DAYS;
            }
            return days;
        } catch (NumberFormatException e) {
            return DEFAULT_ISSUE_CREATION_WINDOW_DAYS;
        }
    }

    public void setIssueCreationWindowDays(int days) {
        if (days < 0) {
            throw new BadRequestException("Issue creation window days must be 0 or greater");
        }

        Optional<Settings> existing = findSettingByKey(ISSUE_CREATION_WINDOW_DAYS_KEY);
        String value = String.valueOf(days);
        if (existing.isPresent()) {
            updateSetting(ISSUE_CREATION_WINDOW_DAYS_KEY, value, null, null);
        } else {
            createSetting(
                    ISSUE_CREATION_WINDOW_DAYS_KEY,
                    value,
                    "Días máximos para crear incidencias tras el cierre de un pedido",
                    "issues");
        }
    }

    // ── Upload Settings ──

    public int getUploadMaxFileSizeMb() {
        String value = getSettingValue("upload.max_file_size_mb", "5");
        try {
            int mb = Integer.parseInt(value);
            return mb > 0 ? mb : 5;
        } catch (NumberFormatException e) {
            return 5;
        }
    }

    public void setUploadMaxFileSizeMb(int mb) {
        if (mb <= 0) {
            throw new BadRequestException("Max file size must be greater than 0");
        }
        Optional<Settings> existing = findSettingByKey("upload.max_file_size_mb");
        String value = String.valueOf(mb);
        if (existing.isPresent()) {
            updateSetting("upload.max_file_size_mb", value, null, null);
        } else {
            createSetting("upload.max_file_size_mb", value, "Tamaño máximo de archivo en MB", "upload");
        }
    }

    // ── AI / Ollama Settings ──

    public String getOllamaApiUrl() {
        return getSettingValue("ai.ollama_api_url", "http://localhost:11434");
    }

    public void setOllamaApiUrl(@NonNull String apiUrl) {
        Optional<Settings> existing = findSettingByKey("ai.ollama_api_url");
        if (existing.isPresent()) {
            updateSetting("ai.ollama_api_url", apiUrl, null, null);
        } else {
            createSetting("ai.ollama_api_url", apiUrl, "URL de la API de Ollama", "ai");
        }
    }

    public String getOllamaModel() {
        return getSettingValue("ai.ollama_model", "phi3:mini");
    }

    public void setOllamaModel(@NonNull String model) {
        Optional<Settings> existing = findSettingByKey("ai.ollama_model");
        if (existing.isPresent()) {
            updateSetting("ai.ollama_model", model, null, null);
        } else {
            createSetting("ai.ollama_model", model, "Modelo de Ollama a utilizar", "ai");
        }
    }

    // ── IndexNow (avisos a Bing y otros buscadores) ──

    public boolean isIndexNowEnabled() {
        return "true".equalsIgnoreCase(getSettingValue("indexnow.enabled", "false"));
    }

    public void setIndexNowEnabled(boolean enabled) {
        String value = String.valueOf(enabled);
        Optional<Settings> existing = findSettingByKey("indexnow.enabled");
        if (existing.isPresent()) {
            updateSetting("indexnow.enabled", value, null, null);
        } else {
            createSetting("indexnow.enabled", value, "Avisar a los buscadores (IndexNow) de las páginas públicas que cambian", "indexnow");
        }
    }

    public String getIndexNowKey() {
        return getSettingValue("indexnow.key", "");
    }

    public void setIndexNowKey(@NonNull String key) {
        Optional<Settings> existing = findSettingByKey("indexnow.key");
        if (existing.isPresent()) {
            updateSetting("indexnow.key", key, null, null);
        } else {
            createSetting("indexnow.key", key, "Clave de IndexNow, publicada en /indexnow-key.txt", "indexnow");
        }
    }

    // ── OAuth / Login Settings ──

    public boolean isOAuthProviderEnabled(@NonNull String provider) {
        return "true".equalsIgnoreCase(getSettingValue("oauth." + provider + ".enabled", "false"));
    }

    public String getOAuthProviderClientId(@NonNull String provider) {
        return getSettingValue("oauth." + provider + ".client_id", "");
    }

    public String getOAuthProviderClientSecret(@NonNull String provider) {
        return getSettingValue("oauth." + provider + ".client_secret", "");
    }

    public void setOAuthProviderEnabled(@NonNull String provider, boolean enabled) {
        String key = "oauth." + provider + ".enabled";
        String value = String.valueOf(enabled);
        Optional<Settings> existing = findSettingByKey(key);
        if (existing.isPresent()) {
            updateSetting(key, value, null, null);
        } else {
            createSetting(key, value, "Habilitar inicio de sesión con " + provider, "oauth");
        }
    }

    public void setOAuthProviderClientId(@NonNull String provider, @NonNull String clientId) {
        String key = "oauth." + provider + ".client_id";
        Optional<Settings> existing = findSettingByKey(key);
        if (existing.isPresent()) {
            updateSetting(key, clientId, null, null);
        } else {
            createSetting(key, clientId, provider + " OAuth Client ID", "oauth");
        }
    }

    public void setOAuthProviderClientSecret(@NonNull String provider, @NonNull String clientSecret) {
        String key = "oauth." + provider + ".client_secret";
        Optional<Settings> existing = findSettingByKey(key);
        if (existing.isPresent()) {
            updateSetting(key, clientSecret, null, null);
        } else {
            createSetting(key, clientSecret, provider + " OAuth Client Secret", "oauth");
        }
    }

    // ── Backward-compatible Google helpers ──

    public boolean isOAuthGoogleEnabled() {
        return isOAuthProviderEnabled("google");
    }

    public String getOAuthGoogleClientId() {
        return getOAuthProviderClientId("google");
    }

    public String getOAuthGoogleClientSecret() {
        return getOAuthProviderClientSecret("google");
    }

    public void setOAuthGoogleEnabled(boolean enabled) {
        setOAuthProviderEnabled("google", enabled);
    }

    public void setOAuthGoogleClientId(@NonNull String clientId) {
        setOAuthProviderClientId("google", clientId);
    }

    public void setOAuthGoogleClientSecret(@NonNull String clientSecret) {
        setOAuthProviderClientSecret("google", clientSecret);
    }
}
