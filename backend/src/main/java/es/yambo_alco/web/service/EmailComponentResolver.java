package es.yambo_alco.web.service;

import es.yambo_alco.web.repository.EmailCommonElementRepository;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** Resolve linked definitions at delivery time; missing definitions retain their embedded fallback. */
final class EmailComponentResolver {
    private final EmailCommonElementRepository repository;
    private final Map<String, String> definitions = new HashMap<>();
    private int remaining = 1000;

    EmailComponentResolver(EmailCommonElementRepository repository) { this.repository = repository; }

    String resolve(String source) {
        if (source == null || !source.contains("data-ee-component") || repository == null) return source;
        var document = Jsoup.parseBodyFragment(source);
        document.outputSettings().prettyPrint(false);
        expand(document.body(), Set.of(), 0);
        return document.body().html();
    }

    private void expand(Element parent, Set<String> ancestors, int depth) {
        if (depth > 12 || remaining <= 0) return;
        for (Element element : parent.children()) {
            if (--remaining < 0) return;
            String key = element.attr("data-ee-component");
            Set<String> path = ancestors;
            if (!key.isBlank()) {
                if (ancestors.contains(key)) continue;
                path = new HashSet<>(ancestors); path.add(key);
                String html = definitions.computeIfAbsent(key, name -> repository.findByKey(name)
                        .map(item -> item.getHtml()).filter(value -> value != null && !value.isBlank()).orElse(""));
                // Keep th:with, per-instance values and styles on the existing wrapper.
                if (!html.isBlank()) element.html(html);
            }
            expand(element, path, depth + (key.isBlank() ? 0 : 1));
        }
    }
}
