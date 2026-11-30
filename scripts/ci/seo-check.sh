#!/usr/bin/env bash
# Comprobación SEO de la web publicada (issue #139). La lanza Jenkins al final de los
# builds de main y develop, contra lo que hay desplegado en ese momento.
#
#   scripts/ci/seo-check.sh https://yambo.cabrasky.net indexable
#   scripts/ci/seo-check.sh https://dev.yambo.cabrasky.net noindex
#
# Revisa portada, un proyecto y una actividad (sacados del sitemap), robots.txt y
# sitemap.xml: estado HTTP, canónica, robots y enlaces rastreables en el HTML inicial.
# Y que las variantes con barra final y por http redirigen a la URL final en HTTPS.
# Sale con 1 si algo falla.
set -u

BASE="${1:?Uso: seo-check.sh <url-base> [indexable|noindex]}"
BASE="${BASE%/}"
EXPECT="${2:-indexable}"
UA="YamboSeoCheck/1.0 (+${BASE})"
FAILED=0

ok()   { echo "  ✓ $*"; }
fail() { echo "  ✗ $*"; FAILED=1; }
warn() { echo "  ! $*"; }

# fetch URL → deja estado, Location y cuerpo en variables (sin seguir redirecciones,
# sin ficheros temporales: funciona igual en Linux y en Git Bash con el curl de Windows)
fetch() {
    local raw
    raw=$(curl -sS -A "$UA" --max-time 20 -i "$1" 2>/dev/null) || raw=""
    STATUS=$(printf '%s\n' "$raw" | awk 'NR == 1 { print $2; exit }')
    STATUS="${STATUS:-000}"
    # Las cabeceras acaban en la primera línea vacía (o solo con \r)
    LOCATION=$(printf '%s\n' "$raw" | awk '/^\r?$/ { exit } tolower($0) ~ /^location:/ { sub(/^[^:]*: */, ""); sub(/\r$/, ""); print; exit }')
    BODY=$(printf '%s\n' "$raw" | awk 'body { print; next } /^\r?$/ { body = 1 }')
}

# check_page URL: HTML inicial servido por SSR
check_page() {
    local url="$1" name="$2" canonical robots links
    echo "$name ($url)"
    fetch "$url"
    [ "$STATUS" = "200" ] && ok "HTTP 200" || { fail "HTTP $STATUS (se esperaba 200)"; return; }

    canonical=$(printf '%s' "$BODY" | grep -o '<link[^>]*rel="canonical"[^>]*>' | head -1 | grep -o 'href="[^"]*"' | cut -d'"' -f2)
    if [ "$canonical" = "$url" ]; then ok "canónica = $canonical"; else fail "canónica «${canonical:-ninguna}» (se esperaba $url)"; fi

    robots=$(printf '%s' "$BODY" | grep -o '<meta[^>]*name="robots"[^>]*>' | head -1 | grep -o 'content="[^"]*"' | cut -d'"' -f2)
    if [ "$EXPECT" = "indexable" ]; then
        case "$robots" in *noindex*) fail "robots «$robots» (se esperaba indexable)" ;; *) ok "robots «${robots:-sin meta}»" ;; esac
    else
        case "$robots" in *noindex*) ok "robots «$robots»" ;; *) fail "robots «${robots:-sin meta}» (este entorno no debe indexarse)" ;; esac
    fi

    # Enlaces que un buscador puede seguir sin ejecutar JavaScript
    links=$(printf '%s' "$BODY" | grep -o '<a [^>]*href="\(/[^"/][^"]*\|/\|'"$BASE"'[^"]*\)"' | wc -l | tr -d ' ')
    if [ "${links:-0}" -ge 3 ]; then ok "$links enlaces rastreables en el HTML inicial"; else fail "solo ${links:-0} enlaces rastreables en el HTML inicial"; fi
}

# check_redirect URL ESPERADA [raiz]: un salto, permanente, directo a la URL final.
# Con «raiz», https://dominio y https://dominio/ cuentan como la misma URL.
check_redirect() {
    local url="$1" expected="$2" root="${3:-}" target
    fetch "$url"
    target="$LOCATION"
    case "$target" in /*) target="$BASE$target" ;; esac
    if [ -n "$root" ]; then target="${target%/}"; expected="${expected%/}"; fi
    if { [ "$STATUS" = "301" ] || [ "$STATUS" = "308" ]; } && [ "$target" = "$expected" ]; then
        ok "$url → $STATUS $expected"
    else
        fail "$url → $STATUS ${LOCATION:-sin Location} (se esperaba 301 a $expected)"
    fi
}

echo "== Comprobación SEO de $BASE ($EXPECT)"

echo "robots.txt"
fetch "$BASE/robots.txt"
if [ "$STATUS" = "200" ]; then ok "HTTP 200"; else fail "HTTP $STATUS"; fi
if [ "$EXPECT" = "indexable" ]; then
    printf '%s' "$BODY" | grep -q "^Sitemap: $BASE/sitemap.xml" && ok "declara el sitemap" || fail "no declara Sitemap: $BASE/sitemap.xml"
fi

echo "sitemap.xml"
fetch "$BASE/sitemap.xml"
LOCS=""
if [ "$STATUS" = "200" ] && printf '%s' "$BODY" | grep -q '<urlset'; then
    LOCS=$(printf '%s' "$BODY" | grep -o '<loc>[^<]*</loc>' | sed 's/<\/\?loc>//g')
    ok "HTTP 200, $(printf '%s\n' "$LOCS" | grep -c .) URL"
    foreign=$(printf '%s\n' "$LOCS" | grep -v "^$BASE\(/\|$\)" | head -3)
    [ -z "$foreign" ] && ok "todas en $BASE" || fail "URL de otro origen: $foreign"
    slashed=$(printf '%s\n' "$LOCS" | grep '/$' | head -3)
    [ -z "$slashed" ] && ok "ninguna con barra final" || fail "con barra final: $slashed"
else
    fail "HTTP $STATUS o no es un sitemap"
fi

check_page "$BASE" "Portada"

PROJECT=$(printf '%s\n' "$LOCS" | grep "^$BASE/proyectos/" | head -1)
if [ -n "$PROJECT" ]; then check_page "$PROJECT" "Proyecto"; else warn "el sitemap no tiene proyectos: no se comprueba la ficha"; fi

ACTIVITY=$(printf '%s\n' "$LOCS" | grep "^$BASE/actividades/" | head -1)
if [ -n "$ACTIVITY" ]; then check_page "$ACTIVITY" "Actividad"; else warn "el sitemap no tiene actividades indexables: no se comprueba la ficha"; fi

echo "Redirecciones"
check_redirect "$BASE/proyectos/" "$BASE/proyectos"
case "$BASE" in
    https://*) check_redirect "http://${BASE#https://}/" "$BASE" raiz ;;
    *) warn "la URL base no es HTTPS: no se comprueba la redirección desde http" ;;
esac

echo
if [ "$FAILED" = 0 ]; then echo "SEO: todo correcto"; else echo "SEO: hay problemas (ver ✗)"; fi
exit "$FAILED"
