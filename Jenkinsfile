// ============================================================================
// Jenkinsfile — yambo-web CI/CD pipeline (v2 — parametrizado)
// ============================================================================
// Estrategia de despliegue:
//   main/master   → PRODUCCIÓN = Hetzner CX33 (kubeconfig hetzner)
//   develop       → LOCAL = k3s .22 (acceso público vía nginx .21)
//   otras ramas   → solo test + sonar (sin deploy)
//   PRs           → test + sonar (sin deploy)
//
// Transporte (patrón validado con mantelio):
//   Jenkins (k3s .22, solo ssh) → ssh BUILD_HOST (.21, docker) → build + push
//   → kubectl --kubeconfig <según rama> apply (kustomize overlays)
//
// TODOS los valores sensibles/de entorno vienen de credenciales Jenkins
// (NUNCA hardcodeados): registry, hosts, dominios, kubeconfigs, tokens.
// ============================================================================

pipeline {
    agent any

    parameters {
        booleanParam(
            name: 'FORCE_REBUILD',
            defaultValue: false,
            description: 'Force full rebuild + redeploy even without code changes.'
        )
        booleanParam(
            name: 'FORCE_PROD_DEPLOY',
            defaultValue: false,
            description: 'Redeploy existing images to production (main only, skips build).'
        )
    }

    options {
        // Un solo build a la vez por rama: un push nuevo cancela el build anterior.
        // Varios builds de develop a la vez saturaban el BUILD_HOST (.21) y se
        // quedaban colgados en Sonar (2026-11-30).
        disableConcurrentBuilds(abortPrevious: true)
    }

    environment {
        // ── Credenciales Jenkins (configurar en Manage Jenkins → Credentials) ──
        //   yambo-ssh-key        : SSH private key (id_deploy) para BUILD_HOST
        //   yambo-build-host     : "<usuario>@192.168.1.21" (no root; grupo docker)
        //   yambo-registry       : "192.168.1.21:5000"
        //   yambo-registry-user  : usuario registry (Fase 3)
        //   yambo-registry-pass  : password registry (Fase 3)
        //   yambo-sonar-url      : "http://192.168.1.21:9000"
        //   yambo-sonar-token    : token sonar (Fase 2)
        //   github               : credencial GitHub existente (jobs brain-web/mantelio)
        SSH_KEY          = credentials('yambo-ssh-key')
        BUILD_HOST       = credentials('yambo-build-host')
        REGISTRY_USER    = credentials('yambo-registry-user')
        REGISTRY_PASS    = credentials('yambo-registry-pass')
        SONAR_HOST_URL   = credentials('yambo-sonar-url')
        SONAR_AUTH_TOKEN = credentials('yambo-sonar-token')

        // ── Imágenes ─────────────────────────────────────────────────────────
        // Registry local por LAN (develop → k3s .22)
        REGISTRY = credentials('yambo-registry-host-dev')
        FRONTEND_IMAGE = "${REGISTRY}/yambo-web-frontend"
        BACKEND_IMAGE  = "${REGISTRY}/yambo-web-backend"
        // Registry vía NetBird para Hetzner (main → producción)
        REGISTRY_HETZNER = credentials('yambo-registry-host-prod')
        FRONTEND_IMAGE_HETZNER = "${REGISTRY_HETZNER}/yambo-web-frontend"
        BACKEND_IMAGE_HETZNER  = "${REGISTRY_HETZNER}/yambo-web-backend"

        // ── Dominios públicos (DNS gestionado en BIND .21 + Cloudflare) ──────
        PROD_DOMAIN = 'yambo.cabrasky.net'
        DEV_DOMAIN  = 'dev.yambo.cabrasky.net'

        // ── Cachés de dependencias en BUILD_HOST ─────────────────────────────
        // Volúmenes Docker con nombre: sobreviven a los contenedores --rm y al
        // borrado de ${REMOTE_DIR}, así que Maven, npm y Sonar no vuelven a
        // descargar lo que ya tienen. Se comparten entre ramas y builds; para
        // empezar de cero: `docker volume rm yambo-ci-m2 yambo-ci-npm yambo-ci-sonar yambo-ci-sonar-cli`.
        M2_CACHE    = 'yambo-ci-m2'
        NPM_CACHE   = 'yambo-ci-npm'
        SONAR_CACHE = 'yambo-ci-sonar'
        // Aparte: el escáner del frontend corre en paralelo con el del backend
        SONAR_CLI_CACHE = 'yambo-ci-sonar-cli'

        // ── Namespaces ───────────────────────────────────────────────────────
        NS_PROD = 'yambo'
        NS_DEV  = 'yambo-develop'
    }

    stages {

        // ═══════════════════════════════════════════════════════════════════
        // Phase 1 — Checkout
        // ═══════════════════════════════════════════════════════════════════
        stage('Checkout') {
            steps { checkout scm }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 2 — Detect changes
        // ═══════════════════════════════════════════════════════════════════
        stage('Detect Changes') {
            steps {
                script {
                    env.IS_PR = env.CHANGE_ID ? 'true' : 'false'
                    env.IS_MAIN   = (env.BRANCH_NAME == 'main' || env.BRANCH_NAME == 'master') ? 'true' : 'false'
                    env.IS_DEV    = (env.BRANCH_NAME == 'develop') ? 'true' : 'false'

                    // Directorio de build AISLADO por rama+build en BUILD_HOST.
                    // Antes era un /tmp/yambo-ci FIJO y compartido por TODAS las
                    // ramas/builds: dos builds concurrentes colisionaban (el
                    // `rm -rf` de Prepare de uno borraba el /app montado de otro
                    // a mitad del mvnw -> "jacoco.exec No such file" y
                    // "/app/pom.xml isn't a file"). Un dir unico evita la carrera.
                    env.REMOTE_DIR = '/tmp/yambo-ci-' +
                        env.BRANCH_NAME.toLowerCase().replaceAll('[^a-z0-9]+', '-').replaceAll('(^-+|-+$)', '') +
                        '-' + env.BUILD_NUMBER

                    // Versiones
                    env.FRONTEND_VER = sh(
                        script: "grep '\"version\"' frontend/package.json | head -1 | sed 's/.*\"version\": \"\\(.*\\)\".*/\\1/'",
                        returnStdout: true
                    ).trim()
                    env.BACKEND_VER = sh(
                        script: "cd backend && chmod +x mvnw && ./mvnw help:evaluate -Dexpression=project.version -q -DforceStdout",
                        returnStdout: true
                    ).trim()

                    // Tags de imagen
                    def shortSha = sh(script: "git rev-parse --short HEAD", returnStdout: true).trim()
                    if (env.IS_MAIN == 'true') {
                        env.FRONTEND_TAG = env.FRONTEND_VER
                        env.BACKEND_TAG  = env.BACKEND_VER
                    } else {
                        def slug = env.BRANCH_NAME.toLowerCase().replaceAll('[^a-z0-9]+', '-').replaceAll('^-+|-+$', '')
                        env.FRONTEND_TAG = "branch-${slug}-${shortSha}"
                        env.BACKEND_TAG  = "branch-${slug}-${shortSha}"
                    }

                    // Cambios (solo main/develop hacen deploy)
                    // Se compara con el último build de la rama que terminó bien, no solo con
                    // el commit anterior: si un build falla, sus cambios siguen pendientes
                    // y el siguiente los vuelve a probar. Sin build previo correcto (o si ese
                    // commit ya no existe), HEAD~1.
                    def lastGood = env.GIT_PREVIOUS_SUCCESSFUL_COMMIT
                    def lastGoodExists = lastGood && sh(script: "git cat-file -e ${lastGood}^{commit}", returnStatus: true) == 0
                    def baseRef = lastGoodExists ? lastGood : 'HEAD~1'
                    echo "Cambios desde ${baseRef}"
                    def changedFiles = sh(
                        script: "git diff --name-only ${baseRef}...HEAD || true",
                        returnStdout: true
                    ).trim().split('\n').findAll { it?.trim() }

                    // El commit de tag que hace este pipeline (stage 'Update Image Tag')
                    // toca k8s/ → sin este corte dispararía otro build → bucle infinito.
                    def lastMsg = sh(script: "git log -1 --pretty=%s", returnStdout: true).trim()

                    if (params.FORCE_REBUILD) {
                        env.FE_CHANGED  = 'true'
                        env.BE_CHANGED  = 'true'
                        env.INFRA_CHANGED = 'true'
                    } else if (lastMsg.contains('[skip ci]')) {
                        echo "Commit de CI (${lastMsg}) → nada que construir."
                        env.FE_CHANGED  = 'false'
                        env.BE_CHANGED  = 'false'
                        env.INFRA_CHANGED = 'false'
                    } else if (changedFiles.isEmpty()) {
                        env.FE_CHANGED  = 'true'
                        env.BE_CHANGED  = 'true'
                        env.INFRA_CHANGED = 'false'
                    } else {
                        env.FE_CHANGED  = changedFiles.any { it.startsWith('frontend/') } ? 'true' : 'false'
                        env.BE_CHANGED  = changedFiles.any { it.startsWith('backend/') } ? 'true' : 'false'
                        env.INFRA_CHANGED = changedFiles.any { it.startsWith('k8s/') || it == 'Jenkinsfile' || it.startsWith('scripts/') } ? 'true' : 'false'
                    }
                    env.DEPLOYABLE_CHANGED = (env.FE_CHANGED == 'true' || env.BE_CHANGED == 'true' || env.INFRA_CHANGED == 'true' || params.FORCE_REBUILD) ? 'true' : 'false'

                    echo "branch=${env.BRANCH_NAME} main=${env.IS_MAIN} dev=${env.IS_DEV} FE=${env.FE_CHANGED} BE=${env.BE_CHANGED} infra=${env.INFRA_CHANGED} deployable=${env.DEPLOYABLE_CHANGED}"
                }
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 2.5 — Prepare Build Host (transferir código a BUILD_HOST .21)
        // ═══════════════════════════════════════════════════════════════════
        // Necesario SIEMPRE que haya deploy (aunque solo cambie infra):
        // los stages Test/Sonar se saltan si no hay cambios FE/BE y el
        // deploy necesita ${REMOTE_DIR} con el código.
        // FIX 2026-09-23: los contenedores de Test/Sonar (maven, node) escriben
        // backend/target y frontend/node_modules vía bind mount con otro owner
        // → el `rm -rf` del usuario ssh fallaba con "Permission denied". Si el
        // rm normal falla, se borra desde un contenedor (mismo daemon docker
        // que creó los ficheros, así que siempre tiene permiso).
        stage('Prepare Build Host') {
            when {
                expression { env.DEPLOYABLE_CHANGED == 'true' && !params.FORCE_PROD_DEPLOY }
            }
            steps {
                sh """
                    tar czf - --exclude=.git --exclude=node_modules --exclude=frontend/node_modules --exclude=backend/target . | \
                    ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                        'if [ -e ${REMOTE_DIR} ]; then \
                           rm -rf ${REMOTE_DIR} 2>/dev/null || \
                           docker run --rm -v /tmp:/host-tmp alpine:3 rm -rf /host-tmp/yambo-ci; \
                         fi && \
                         [ ! -e ${REMOTE_DIR} ] && \
                         mkdir -p ${REMOTE_DIR} && tar xzf - -C ${REMOTE_DIR} && ls ${REMOTE_DIR} | head -20'
                """
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 3 — Test (en BUILD_HOST con contenedores; .21 no tiene mvn/node)
        // ═══════════════════════════════════════════════════════════════════
        stage('Test') {
            when {
                expression { env.DEPLOYABLE_CHANGED == 'true' && !params.FORCE_PROD_DEPLOY }
            }
            parallel {
                stage('Backend Test') {
                    when { expression { env.BE_CHANGED == 'true' } }
                    steps {
                        script {
                            sh """
                                tar czf - --exclude=.git --exclude=node_modules backend | \
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'mkdir -p ${REMOTE_DIR} && tar xzf - -C ${REMOTE_DIR} && \
                                     docker run --rm --cpus=1 -v ${REMOTE_DIR}/backend:/app -w /app \
                                       -v ${M2_CACHE}:/root/.m2 \
                                       maven:3.9-eclipse-temurin-21 sh -c "chmod +x mvnw && ./mvnw verify -T 1C -B -q"'
                            """
                        }
                    }
                }
                stage('Frontend Test') {
                    when { expression { env.FE_CHANGED == 'true' } }
                    steps {
                        script {
                            sh """
                                tar czf - --exclude=.git --exclude=node_modules frontend | \
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'mkdir -p ${REMOTE_DIR} && tar xzf - -C ${REMOTE_DIR} && \
                                     docker run --rm --cpus=1 -v ${REMOTE_DIR}/frontend:/app -w /app \
                                       -v ${NPM_CACHE}:/root/.npm \
                                       node:22-alpine sh -c "npm install --prefer-offline --no-audit --no-fund && npm run typecheck && npm run build"'
                            """
                        }
                    }
                }
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 4 — SonarQube (BUILD_HOST → sonar.cabrasky.net/.21:9000)
        // ═══════════════════════════════════════════════════════════════════
                stage('SonarQube') {
            when {
                expression { env.DEPLOYABLE_CHANGED == 'true' && !params.FORCE_PROD_DEPLOY }
            }
            parallel {
                stage('Backend Sonar') {
                    when { expression { env.BE_CHANGED == 'true' } }
                    steps {
                        script {
                            def sonarArgs = ''

                            if (env.IS_PR == 'true') {
                                sonarArgs = "-Dsonar.pullrequest.key=${env.CHANGE_ID} -Dsonar.pullrequest.branch=${env.CHANGE_BRANCH} -Dsonar.pullrequest.base=${env.CHANGE_TARGET}"
                            } else if (env.IS_MAIN != 'true') {
                                sonarArgs = "-Dsonar.branch.name=${env.BRANCH_NAME}"
                            }
                            sh """
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'cd ${REMOTE_DIR}/backend && \
                                     docker run --rm --cpus=1 --network=host -v ${REMOTE_DIR}/backend:/app -w /app \
                                       -v ${M2_CACHE}:/root/.m2 -v ${SONAR_CACHE}:/root/.sonar \
                                       maven:3.9-eclipse-temurin-21 sh -c "./mvnw org.sonarsource.scanner.maven:sonar-maven-plugin:4.0.0.4121:sonar -Dsonar.projectKey=yambo-backend -Dsonar.projectName=yambo-backend -Dsonar.coverage.jacoco.xmlReportPaths=target/jacoco-report/jacoco.xml -Dsonar.host.url=${SONAR_HOST_URL} -Dsonar.login=${SONAR_AUTH_TOKEN} ${sonarArgs}"'
                            """
                        }
                    }
                }
                stage('Frontend Sonar') {
                    when { expression { env.FE_CHANGED == 'true' } }
                    steps {
                        script {
                            // SONAR_SCANNER_OPTS limita el heap del JVM del escáner y
                            // sonar.javascript.node.maxspace limita el runtime Node.js embedded
                            def sonarArgs = ''

                            if (env.IS_PR == 'true') {
                                sonarArgs = "--define sonar.pullrequest.key=${env.CHANGE_ID} --define sonar.pullrequest.branch=${env.CHANGE_BRANCH} --define sonar.pullrequest.base=${env.CHANGE_TARGET}"
                            } else if (env.IS_MAIN != 'true') {
                                sonarArgs = "--define sonar.branch.name=${env.BRANCH_NAME}"
                            }
                            sh """
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'cd ${REMOTE_DIR}/frontend && \
                                     docker run --rm --cpus=1 --network=host -v ${REMOTE_DIR}/frontend:/app -w /app \
                                       -u 0:0 -v ${SONAR_CLI_CACHE}:/root/.sonar -e SONAR_USER_HOME=/root/.sonar \
                                       -e SONAR_SCANNER_OPTS=-Xmx1024m \
                                       sonarsource/sonar-scanner-cli:11 sonar-scanner -Dsonar.host.url=${SONAR_HOST_URL} -Dsonar.login=${SONAR_AUTH_TOKEN} -Dsonar.projectBaseDir=/app -Dsonar.javascript.node.maxspace=1024 ${sonarArgs}'
                            """
                        }
                    }
                }
            }
        }

        // Phase 5 — Docker Build & Push (BUILD_HOST → REGISTRY)
        // ═══════════════════════════════════════════════════════════════════
        // NOTA: builds SECUENCIALES y con --memory limitado. La VM infra (.21)
        // tiene 3 GB RAM (Sonar+Postgres+registry+NetBird ya consumen ~2 GB);
        // el parallel de Maven+Node la tumba por swap thrashing.
        stage('Docker Build & Push') {
            when {
                expression { env.DEPLOYABLE_CHANGED == 'true' && !params.FORCE_PROD_DEPLOY }
            }
            stages {
                stage('Frontend Image') {
                    when { expression { env.FE_CHANGED == 'true' || env.INFRA_CHANGED == 'true' } }
                    steps {
                        script {
                            sh """
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'cd ${REMOTE_DIR} && \
                                     docker version --format "docker {{.Server.Version}}" && \
                                     DOCKER_BUILDKIT=1 docker build --memory=1g --memory-swap=1g -t ${FRONTEND_IMAGE}:${env.FRONTEND_TAG} frontend && \
                                     echo ${REGISTRY_PASS} | docker login ${REGISTRY} -u ${REGISTRY_USER} --password-stdin && \
                                     docker push ${FRONTEND_IMAGE}:${env.FRONTEND_TAG}'
                            """
                        }
                    }
                }
                stage('Backend Image') {
                    when { expression { env.BE_CHANGED == 'true' || env.INFRA_CHANGED == 'true' } }
                    steps {
                        script {
                            sh """
                                ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                                    'cd ${REMOTE_DIR} && \
                                     DOCKER_BUILDKIT=1 docker build --memory=1g --memory-swap=1g -t ${BACKEND_IMAGE}:${env.BACKEND_TAG} backend && \
                                     echo ${REGISTRY_PASS} | docker login ${REGISTRY} -u ${REGISTRY_USER} --password-stdin && \
                                     docker push ${BACKEND_IMAGE}:${env.BACKEND_TAG}'
                            """
                        }
                    }
                }
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 6 — Update Image Tag (GitOps → Argo CD)
        // ═══════════════════════════════════════════════════════════════════
        // Jenkins escribe el tag RECIÉN CONSTRUIDO en el overlay que vigila
        // Argo CD y hace commit + push a la rama. Así Argo CD despliega
        // exactamente la imagen de este build (no depende de que Image Updater
        // adivine el tag: `alphabetical` sobre short-SHAs no elige el último).
        //   develop → k8s/overlays/develop  (Application yambo-develop, auto-sync)
        //   main    → k8s/overlays/hetzner  (Application yambo-prod, sync manual)
        // Solo se toca el tag de la imagen que se ha construido en este build.
        // El commit lleva [skip ci] (ver 'Detect Changes') para no re-disparar.
        // Requiere que la credencial 'github' (usuario + token) tenga permiso
        // de push sobre la rama.
        stage('Update Image Tag (GitOps)') {
            when {
                allOf {
                    expression { env.IS_PR == 'false' }
                    expression { env.IS_MAIN == 'true' || env.IS_DEV == 'true' }
                    expression { env.DEPLOYABLE_CHANGED == 'true' && !params.FORCE_PROD_DEPLOY }
                }
            }
            steps {
                script {
                    def overlay = (env.IS_MAIN == 'true') ? 'k8s/overlays/hetzner' : 'k8s/overlays/develop'
                    def bumpFe = (env.FE_CHANGED == 'true' || env.INFRA_CHANGED == 'true')
                    def bumpBe = (env.BE_CHANGED == 'true' || env.INFRA_CHANGED == 'true')
                    withEnv([
                        "KUSTOMIZATION=${overlay}/kustomization.yaml",
                        "BUMP_FE=${bumpFe}",
                        "BUMP_BE=${bumpBe}"
                    ]) {
                        withCredentials([gitUsernamePassword(credentialsId: 'github', gitToolName: 'Default')]) {
                            sh '''
                                set -e
                                # Partir de la punta actual de la rama (puede haber avanzado durante el build)
                                git fetch origin "$BRANCH_NAME"
                                git checkout -q -f --detach FETCH_HEAD

                                if [ "$BUMP_FE" = "true" ]; then
                                    sed -i "/- name: yambo-web-frontend$/,/newTag:/ s|newTag:.*|newTag: \\"$FRONTEND_TAG\\"|" "$KUSTOMIZATION"
                                fi
                                if [ "$BUMP_BE" = "true" ]; then
                                    sed -i "/- name: yambo-web-backend$/,/newTag:/ s|newTag:.*|newTag: \\"$BACKEND_TAG\\"|" "$KUSTOMIZATION"
                                fi

                                if git diff --quiet -- "$KUSTOMIZATION"; then
                                    echo "El overlay ya apunta a estos tags; nada que commitear."
                                    exit 0
                                fi
                                git diff -- "$KUSTOMIZATION"
                                git -c user.name="Jenkins CI" -c user.email="jenkins@cabrasky.net" \\
                                    commit -q -m "chore(cd): desplegar imágenes del build #$BUILD_NUMBER en $BRANCH_NAME [skip ci]" -- "$KUSTOMIZATION"

                                # Reintentos: GitHub a veces responde 500 al push, y la rama puede
                                # haber avanzado durante el build → rebase sobre la punta y reintenta.
                                for intento in 1 2 3; do
                                    if git push origin "HEAD:refs/heads/$BRANCH_NAME"; then
                                        exit 0
                                    fi
                                    echo "Push fallido (intento $intento/3); reintentando..."
                                    sleep $((intento * 15))
                                    git fetch -q origin "$BRANCH_NAME"
                                    git -c user.name="Jenkins CI" -c user.email="jenkins@cabrasky.net" rebase -q FETCH_HEAD
                                done
                                echo "No se pudo hacer push a $BRANCH_NAME tras 3 intentos." >&2
                                exit 1
                            '''
                        }
                    }
                }
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 7 — Deploy (GitOps con Argo CD)
        // ═══════════════════════════════════════════════════════════════════
        // MIGRACIÓN 2026-09-30: el despliegue ya NO lo hace Jenkins.
        //
        //   ANTES:  Jenkins hacía `kubectl apply` (kustomize) directo al cluster.
        //   AHORA:  Jenkins construye y publica imágenes al registry y escribe
        //           el tag en el overlay (Phase 6).
        //           Argo CD (homelab .22) vigila el repo Git y despliega:
        //             - develop → cluster homelab   (Application yambo-develop, auto-sync)
        //             - main    → cluster hetzner   (Application yambo-prod, sync manual)
        //
        // Definiciones declarativas de las Applications en: argocd/*.yaml
        // Ya no se necesitan las credenciales kubeconfig (yambo-kubeconfig-dev/-prod)
        // en el pipeline: Argo CD tiene sus propias credenciales de cluster.
        //
        // Este stage solo informa; el deploy real es asíncrono vía Argo CD.
        stage('Deploy (GitOps · Argo CD)') {
            when {
                allOf {
                    expression { env.IS_PR == 'false' }
                    expression { env.IS_MAIN == 'true' || env.IS_DEV == 'true' }
                    expression { env.DEPLOYABLE_CHANGED == 'true' }
                }
            }
            steps {
                script {
                    def app = (env.IS_MAIN == 'true') ? 'yambo-prod' : 'yambo-develop'
                    def syncMode = (env.IS_MAIN == 'true') ? 'MANUAL (revisar diff en la UI)' : 'AUTOMÁTICO'
                    echo "🚀 Imágenes publicadas en el registry (frontend: ${env.FRONTEND_TAG}, backend: ${env.BACKEND_TAG})."
                    echo "   Tag escrito en el overlay; lo despliega Argo CD → Application '${app}' (sync: ${syncMode})."
                    echo "   UI: https://argocd.cabrasky.net/applications/${app}"
                }
            }
        }

        // ═══════════════════════════════════════════════════════════════════
        // Phase 8 — Comprobación SEO de la web publicada (issue #139)
        // ═══════════════════════════════════════════════════════════════════
        // Portada, proyecto, actividad, robots.txt y sitemap: estado HTTP, canónica,
        // robots y enlaces rastreables en el HTML inicial; y que las variantes con barra
        // y por http redirigen a la URL final en HTTPS (scripts/ci/seo-check.sh).
        //
        // Revisa lo que está desplegado AHORA: el despliegue de Argo CD es asíncrono (y
        // manual en producción), así que puede ser la versión anterior. Si algo falla el
        // build queda UNSTABLE, sin romperlo: avisa sin bloquear despliegues.
        stage('SEO Check') {
            when {
                allOf {
                    expression { env.IS_PR == 'false' }
                    expression { env.IS_MAIN == 'true' || env.IS_DEV == 'true' }
                }
            }
            steps {
                script {
                    def base = (env.IS_MAIN == 'true') ? "https://${PROD_DOMAIN}" : "https://${DEV_DOMAIN}"
                    // develop no se indexa (SEO_INDEXABLE=false): sus páginas llevan noindex
                    def expect = (env.IS_MAIN == 'true') ? 'indexable' : 'noindex'
                    def rc = sh(script: "bash scripts/ci/seo-check.sh ${base} ${expect}", returnStatus: true)
                    if (rc != 0) {
                        unstable("Comprobación SEO con problemas en ${base} (ver el log del stage)")
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                if (env.REMOTE_DIR) {
                    def rbase = env.REMOTE_DIR.substring(env.REMOTE_DIR.lastIndexOf('/') + 1)
                    // Limpia el dir de build aislado en BUILD_HOST. Si los
                    // contenedores (maven/node) dejaron ficheros con otro owner,
                    // el `rm` normal falla y se borra desde un contenedor con el
                    // mismo daemon docker. Nunca falla el build por la limpieza.
                    sh """
                        ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \\
                            'if [ -e ${REMOTE_DIR} ]; then \\
                               rm -rf ${REMOTE_DIR} 2>/dev/null || \\
                               docker run --rm -v /tmp:/host-tmp alpine:3 rm -rf /host-tmp/${rbase}; \\
                             fi' || true
                    """
                }
                // Sin esto el disco del build host se llena: imágenes de cada build,
                // caché de BuildKit y cachés de dependencias crecen sin límite
                // (ver scripts/ci/cleanup-build-host.sh). Nunca falla el build.
                def builtImages = []
                if (env.FRONTEND_TAG) { builtImages << "${FRONTEND_IMAGE}:${env.FRONTEND_TAG}" }
                if (env.BACKEND_TAG)  { builtImages << "${BACKEND_IMAGE}:${env.BACKEND_TAG}" }
                sh """
                    ssh -o BatchMode=yes -o StrictHostKeyChecking=no -i ${SSH_KEY} ${BUILD_HOST} \
                        'bash -s -- ${builtImages.join(' ')}' < scripts/ci/cleanup-build-host.sh || true
                """
            }
        }
        success {
            script {
                def envName = (env.IS_MAIN == 'true') ? 'PRODUCCIÓN (Hetzner)' : (env.IS_DEV == 'true') ? 'DESARROLLO (local)' : env.BRANCH_NAME
                echo "✅ [yambo] ${env.BRANCH_NAME} → ${envName} desplegado correctamente (build #${env.BUILD_NUMBER})"
                if (env.IS_MAIN == 'true') {
                    echo "   URL: https://${PROD_DOMAIN}"
                } else if (env.IS_DEV == 'true') {
                    echo "   URL: https://${DEV_DOMAIN}"
                }
            }
        }
        failure {
            echo "❌ [yambo] Fallo en build #${env.BUILD_NUMBER} (${env.BRANCH_NAME}) — revisar ${env.BUILD_URL}"
        }
    }
}
