package es.yambo_alco.web.service;

import es.yambo_alco.web.exception.BadRequestException;
import es.yambo_alco.web.exception.ResourceNotFoundException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class SubsidyLogoService {
    private final NamedParameterJdbcTemplate jdbc;

    public record Logo(UUID id, String alt) {}

    public List<Logo> list() {
        return jdbc.query("SELECT id, alt FROM subsidy_logo ORDER BY created_at DESC, id",
                (rs, row) -> new Logo(rs.getObject("id", UUID.class), rs.getString("alt")));
    }

    public Logo upload(MultipartFile file, String alt) {
        String label = alt.strip();
        if (label.isEmpty() || label.length() > 160 || file.isEmpty() || file.getSize() > 2_000_000L) {
            throw new BadRequestException("Indica un texto alternativo y una imagen de hasta 2 MB");
        }
        byte[] image = normalize(file);
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO subsidy_logo (id, alt, image) VALUES (:id, :alt, :image)",
                Map.of("id", id, "alt", label, "image", image));
        return new Logo(id, label);
    }

    public byte[] image(UUID id) {
        return jdbc.query("SELECT image FROM subsidy_logo WHERE id = :id", Map.of("id", id),
                (rs, row) -> rs.getBytes(1)).stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Logo no encontrado"));
    }

    private static byte[] normalize(MultipartFile file) {
        try (var stream = new MemoryCacheImageInputStream(file.getInputStream())) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw invalidImage();
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                String format = reader.getFormatName();
                if (!("png".equalsIgnoreCase(format) || "jpeg".equalsIgnoreCase(format))
                        || reader.getWidth(0) > 1600 || reader.getHeight(0) > 1600) throw invalidImage();
                var source = reader.read(0);
                var png = new BufferedImage(source.getWidth(), source.getHeight(), BufferedImage.TYPE_INT_ARGB);
                var graphics = png.createGraphics();
                try { graphics.drawImage(source, 0, 0, null); } finally { graphics.dispose(); }
                var bytes = new ByteArrayOutputStream();
                ImageIO.write(png, "png", bytes);
                if (bytes.size() > 2_000_000) throw invalidImage();
                return bytes.toByteArray();
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw invalidImage();
        }
    }

    private static BadRequestException invalidImage() {
        return new BadRequestException("El logo debe ser PNG o JPEG válido (hasta 1600 × 1600 píxeles y 2 MB)");
    }
}
