// @nexus-ziko/face — shadery sceny twarzy: „szklana" skóra AI z siecią neuronową (komórki Woronoja z impulsami),
// fresnel i odblask kinowy; węzły sieci na wierzchołkach; cząstki bokeh i płaszczyzny obwodów w tle.
// Kolor przewodni (stan rozmowy) i ciepły akcent (bursztyn) podawane uniformami — zero wartości sztywnych w scenie.

const szum = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453123);
  }
  // komórki Woronoja: x = odległość do najbliższego węzła, y = odległość do drugiego (granica = y - x), z = id komórki
  vec3 woronoj(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    float d1 = 8.0, d2 = 8.0, id = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 o = hash3(i + g);
      vec3 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = o.x; } else if (d < d2) { d2 = d; }
    }
    return vec3(sqrt(d1), sqrt(d2), id);
  }
`;

export const skoraVertex = /* glsl */ `
  #include <morphtarget_pars_vertex>
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  varying vec3 vP;
  varying vec2 vUv;
  void main() {
    vec3 transformed = vec3(position);
    vec3 objectNormal = vec3(normal);
    #include <morphtarget_vertex>
    vec4 wp = modelMatrix * vec4(transformed, 1.0);
    vec4 mv = viewMatrix * wp;
    vN = normalize(normalMatrix * objectNormal);
    vV = normalize(-mv.xyz);
    vW = wp.xyz;
    vP = transformed;
    vUv = uv;
    gl_Position = projectionMatrix * mv;
  }
`;

export const skoraFragment = /* glsl */ `
  precision highp float;
  uniform float uCzas;
  uniform vec3 uKolor;      // kolor stanu (cyjan/lód/iris)
  uniform vec3 uAkcent;     // ciepły akcent (bursztyn) z tyłu/boku
  uniform float uIntensywnosc;
  uniform float uSkala;     // gęstość sieci względem rozmiaru głowy
  uniform vec3 uSwiatlo;    // kierunek światła głównego (view space)
  uniform vec3 uKontra;     // kierunek kontry (view space)
  uniform sampler2D uMapa;  // portret rzutowany na twarz (skóra, oczy, usta)
  uniform float uMaMape;    // 1 = model ma teksturę portretu
  uniform vec2 uOkoL;       // oczy w UV portretu (z metadanych modelu) — powieki i poświata tęczówek
  uniform vec2 uOkoP;
  uniform float uOkoR;      // promień strefy oka w UV (0 = brak metadanych: bez powiek i poświaty)
  uniform float uMrug;      // 0 otwarte … 1 zamknięte
  uniform vec3 uOczyKolor;  // kolor świecenia oczu (nastrój; alarm = czerwień)
  uniform float uOczySila;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  varying vec3 vP;
  varying vec2 vUv;
  ${szum}

  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(vV);
    float ndv = max(dot(n, v), 0.0);
    float fresnel = pow(1.0 - ndv, 2.6);

    // oświetlenie: klucz chłodny z góry-prawej, kontra ciepła zza głowy, wypełnienie z dołu
    vec3 L = normalize(uSwiatlo);
    vec3 K = normalize(uKontra);
    float dif = max(dot(n, L), 0.0);
    float kontra = pow(max(dot(n, K), 0.0), 1.5);
    vec3 h = normalize(L + v);
    float spec = pow(max(dot(n, h), 0.0), 48.0);
    vec3 h2 = normalize(K + v);
    float spec2 = pow(max(dot(n, h2), 0.0), 40.0);

    // sieć neuronowa: granice komórek Woronoja w przestrzeni modelu, dwie oktawy
    vec3 w1 = woronoj(vP * uSkala);
    vec3 w2 = woronoj(vP * uSkala * 2.3 + 17.0);
    float gr1 = 1.0 - smoothstep(0.0, 0.024, w1.y - w1.x);
    float gr2 = 1.0 - smoothstep(0.0, 0.028, w2.y - w2.x);
    // impulsy wędrujące po sieci: faza zależna od id komórki i czasu
    float puls1 = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uCzas * 1.6 + w1.z * 40.0 + vP.y * 3.0), 3.0);
    float puls2 = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uCzas * 2.3 + w2.z * 60.0 - vP.x * 4.0), 4.0);
    // sieć na całej twarzy jak pajęczyna światła: cienkie linie, jaśniejsze w świetle klucza i na krawędziach
    float maska = 0.45 + 0.55 * fresnel + 0.45 * dif;
    float siec = (gr1 * puls1 * 0.9 + gr2 * puls2 * 0.12) * maska;
    // węzły sieci: małe jasne punkty w środkach komórek (bloom robi z nich iskry)
    float wezel = (1.0 - smoothstep(0.0, 0.035, w1.x)) * (0.5 + 0.5 * puls1) * (0.6 + 0.4 * dif) * 0.55;

    // skan: wąski pas światła przesuwający się z dołu do góry
    float skan = exp(-pow((fract(uCzas * 0.09) * 3.2 - 1.4 - vP.y) * 14.0, 2.0)) * 0.1;

    // skóra: portret (gdy jest) oświetlony kluczem chłodnym i kontrą ciepłą, lekko „zeszklony" chłodem; bez portretu —
    // ciemne szkło grafitowo-niebieskie
    vec3 szklo = mix(vec3(0.02, 0.04, 0.065), vec3(0.085, 0.15, 0.2), dif * 0.8 + 0.12);
    // strefy oczu (elipsy wokół źrenic z portretu): powieka = skóra znad oka zsuwająca się w dół przy mrugnięciu
    float dL = length((vUv - uOkoL) * vec2(1.0, 1.7));
    float dP = length((vUv - uOkoP) * vec2(1.0, 1.7));
    float strefaL = 1.0 - smoothstep(uOkoR * 0.85, uOkoR * 1.3, dL);
    float strefaP = 1.0 - smoothstep(uOkoR * 0.85, uOkoR * 1.3, dP);
    float strefa = max(strefaL, strefaP) * step(0.0001, uOkoR);
    vec2 uvSkory = vUv + vec2(0.0, uMrug * uOkoR * 2.1) * strefa;
    // poza kadrem portretu (czubek głowy dopowiedziany przez siatkę) — ciemne przejście zamiast rozciągniętej krawędzi
    vec3 portret = texture2D(uMapa, clamp(uvSkory, 0.0, 1.0)).rgb;
    // tęczówki: poświata w kolorze nastroju (bloom), gaśnie przy zamkniętych powiekach
    float teczowka = max(1.0 - smoothstep(uOkoR * 0.16, uOkoR * 0.48, dL), 1.0 - smoothstep(uOkoR * 0.16, uOkoR * 0.48, dP));
    teczowka *= (1.0 - uMrug) * step(0.0001, uOkoR);
    float pozaKadrem = smoothstep(0.985, 1.03, vUv.y);
    portret = mix(portret, portret * 0.25, pozaKadrem);
    // światło dzielone: cień głęboki, klucz chłodny z lewej, ciepłe owinięcie z prawej (jak we wzorcach)
    // klucz neutralno-ciepły (skóra zachowuje naturalny kolor), chłód tylko jako obrys od strony klucza, ciepło z kontry
    float klucz = pow(dif, 1.2);
    vec3 swiatloSkory = vec3(0.1, 0.095, 0.1) + vec3(1.0, 0.94, 0.88) * klucz + uAkcent * kontra * 0.9;
    vec3 skora = portret * swiatloSkory;
    vec3 baza = mix(szklo, skora, uMaMape);
    vec3 wnetrze = uKolor * (0.06 + 0.1 * (1.0 - ndv)) * mix(1.0, 0.12, uMaMape);
    vec3 cieplo = uAkcent * (kontra * 0.55 + spec2 * 0.5) * mix(1.0, 0.5, uMaMape);
    // linie sieci: cyjan-biel po stronie klucza, bursztyn po stronie kontry
    vec3 kolorSieci = mix(mix(uKolor, vec3(0.85, 0.97, 1.0), 0.35), uAkcent, clamp(kontra * 1.4 - dif * 0.5, 0.0, 1.0));
    // sieć subtelna na środku twarzy (oczy, usta czytelne), mocniejsza ku krawędziom i w cieniu
    float srodek = mix(1.0, 0.9 * pow(1.0 - ndv, 1.6), uMaMape);
    vec3 glow = (kolorSieci * (siec * 1.1 + wezel * 1.3) * srodek + uKolor * (fresnel * 0.55 + skan)) * (0.6 + 0.6 * uIntensywnosc);
    vec3 kolor = baza + wnetrze + cieplo + glow + vec3(0.9, 0.97, 1.0) * spec * 0.18;
    kolor += uOczyKolor * uOczySila * teczowka * (1.6 + 0.5 * sin(uCzas * 3.0));
    gl_FragColor = vec4(kolor, 1.0);
  }
`;

// Węzły na wierzchołkach siatki (points): iskry sieci, migoczące, część w kolorze akcentu.
export const wezlyVertex = /* glsl */ `
  attribute float aFaza;
  attribute float aAkcent;
  uniform float uCzas;
  uniform float uRozmiar;
  varying float vJasnosc;
  varying float vAkcent;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float migot = pow(0.5 + 0.5 * sin(uCzas * 2.4 + aFaza * 6.2831), 6.0);
    vJasnosc = 0.15 + 0.85 * migot;
    vAkcent = aAkcent;
    gl_PointSize = uRozmiar * (0.6 + 1.2 * migot) * (260.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const wezlyFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  varying float vJasnosc;
  varying float vAkcent;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = exp(-d * d * 18.0) * vJasnosc;
    vec3 kolor = mix(uKolor, uAkcent, vAkcent);
    gl_FragColor = vec4(kolor * (1.0 + vJasnosc), a);
  }
`;

// Cząstki tła: bokeh z głębią — im dalej, tym większe i bledsze; część w akcencie; powolny dryf.
export const czastkiVertex = /* glsl */ `
  attribute float aRozmiar;
  attribute float aFaza;
  attribute float aAkcent;
  uniform float uCzas;
  varying float vAlfa;
  varying float vAkcent;
  varying float vMiekkosc;
  void main() {
    vec3 p = position;
    p.y += sin(uCzas * 0.15 + aFaza * 6.2831) * 0.25;
    p.x += cos(uCzas * 0.11 + aFaza * 4.0) * 0.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float glebia = clamp((-mv.z - 3.0) / 12.0, 0.0, 1.0); // 0 blisko, 1 daleko
    float migot = 0.6 + 0.4 * sin(uCzas * 0.9 + aFaza * 12.0);
    vAlfa = (0.08 + 0.35 * (1.0 - glebia)) * migot * 0.32;
    vAkcent = aAkcent;
    vMiekkosc = 6.0 + 14.0 * (1.0 - glebia);
    gl_PointSize = aRozmiar * (1.0 + 2.5 * glebia) * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const czastkiFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  varying float vAlfa;
  varying float vAkcent;
  varying float vMiekkosc;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = exp(-d * d * vMiekkosc) * vAlfa;
    vec3 kolor = mix(uKolor, uAkcent, vAkcent);
    gl_FragColor = vec4(kolor, a);
  }
`;

// Płaszczyzny obwodów w tle: ścieżki biegnące ku głowie z impulsami, zanikające ku krawędziom.
export const obwodyVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const obwodyFragment = /* glsl */ `
  precision highp float;
  uniform float uCzas;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  uniform float uKierunek; // -1 lewa płaszczyzna, 1 prawa
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    // tory poziome: 28 pasów, każdy z własnym przesunięciem i przerwami (jak ścieżki na płytce)
    float tor = floor(vUv.y * 28.0);
    float h = hash(vec2(tor, 1.0));
    float h2 = hash(vec2(tor, 7.0));
    float y = fract(vUv.y * 28.0);
    float linia = 1.0 - smoothstep(0.03, 0.09, abs(y - 0.5));
    // schodki: ścieżka co jakiś czas przeskakuje o pas
    float x = vUv.x + h * 0.4;
    float segment = step(0.35 + h2 * 0.4, fract(x * 3.0 + h));
    float obecnosc = step(0.22, h2) * segment;
    // impuls biegnący po torze w stronę głowy (środek ekranu)
    float kier = uKierunek > 0.0 ? 1.0 - vUv.x : vUv.x;
    float impuls = pow(0.5 + 0.5 * sin(uCzas * (1.2 + h) * 1.6 - kier * 18.0 + h * 9.0), 12.0);
    // zanik: mocniej przy głowie, nic przy krawędzi ekranu i na górze/dole
    float blisko = uKierunek > 0.0 ? 1.0 - vUv.x : vUv.x;
    float zanik = smoothstep(0.0, 0.5, blisko) * (1.0 - smoothstep(0.75, 1.0, blisko)) * (1.0 - pow(abs(vUv.y - 0.5) * 2.0, 3.0));
    vec3 kolor = mix(uKolor, uAkcent, step(0.6, h2));
    float a = linia * obecnosc * zanik * (0.08 + 0.9 * impuls);
    // węzły na końcach segmentów
    float wezel = (1.0 - smoothstep(0.0, 0.06, distance(vec2(fract(x * 3.0 + h), y), vec2(0.35 + h2 * 0.4, 0.5)))) * obecnosc * zanik;
    // tło słabsze niż twarz (ok. 40%): obwody nie konkurują z głową
    gl_FragColor = vec4(kolor * (1.0 + impuls), (a + wezel * 0.5) * 0.4);
  }
`;

// Tło: gradient z poświatą za głową (ciemny grafit → czerń), lekko przesunięty ku chłodowi i ciepłu po bokach.
export const tloVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const tloFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  uniform float uIntensywnosc;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - vec2(0.5, 0.52);
    float r = length(c * vec2(1.0, 1.3));
    vec3 ciemne = vec3(0.012, 0.018, 0.03);
    vec3 czern = vec3(0.004, 0.006, 0.01);
    vec3 kolor = mix(ciemne, czern, smoothstep(0.15, 0.9, r));
    // poświata stanu za głową i ciepło po prawej, chłód po lewej
    kolor += uKolor * exp(-r * r * 9.0) * (0.05 + 0.04 * uIntensywnosc);
    kolor += uAkcent * exp(-pow((vUv.x - 0.9) * 2.2, 2.0)) * 0.035 * (1.0 - r);
    kolor += uKolor * exp(-pow((vUv.x - 0.1) * 2.2, 2.0)) * 0.03 * (1.0 - r);
    // cyfrowa matryca: gęsta siatka punktów z rzadkimi zapalonymi komórkami (w bokeh głębi ostrości)
    vec2 g = vUv * vec2(150.0, 86.0);
    vec2 f = fract(g) - 0.5;
    float matrixDot = 1.0 - smoothstep(0.06, 0.14, length(f));
    float lit = step(0.94, fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453));
    kolor += mix(uKolor, uAkcent, lit * step(0.5, fract(g.x * 0.37))) * matrixDot * (0.01 + 0.06 * lit) * (1.0 - smoothstep(0.15, 0.7, r));
    gl_FragColor = vec4(kolor, 1.0);
  }
`;
