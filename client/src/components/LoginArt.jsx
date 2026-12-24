import './LoginArt.css';

// The drawing on the login page, taken from the design.
// The numbers are only coordinates. Colors and movement are in LoginArt.css.
export function LoginArt() {
  return (
    <svg className="login-art" viewBox="0 0 480 452" aria-hidden="true">
      <defs>
        <clipPath id="tooth-window">
          <path
            d="M94 400C82 330 60 252 68 164 75 86 130 50 180 63c26 7 42 23 60 23s34-16 60-23c50-13 105 23 112 101 8 88-14 166-26 236z"
          />
        </clipPath>
      </defs>
      {/* The window has the shape of a tooth, with the hills of Amman behind it */}
      <g clipPath="url(#tooth-window)">
        <rect className="art-sky" width="480" height="452" />
        <path
          className="art-stars"
          d="M112 118h.1M158 92h.1M196 134h.1M214 100h.1M268 118h.1M306 88h.1M352 104h.1M388 142h.1M330 140h.1M132 156h.1"
        />
        <circle className="art-sun" cx="152" cy="130" r="24" />
        <path className="art-moon" d="M330 92a24 24 0 1 0 22 34 20 20 0 0 1-22-34z" />
        <path
          className="art-cloud"
          d="M262 128h74a11 11 0 0 0 0-22h-8a20 20 0 0 0-38-5 14 14 0 0 0-22 7 10 10 0 0 0-6 20z"
        />
        <path
          className="art-cloud art-cloud--far"
          d="M96 196h46a7 7 0 0 0 0-14h-5a13 13 0 0 0-24-3 9 9 0 0 0-14 4 6 6 0 0 0-3 13z"
        />
        <path
          className="art-birds"
          d="M0 150q5-6 9 0 4-6 9 0M24 138q4-5 8 0 4-5 8 0M30 160q4-5 7 0 3-5 7 0"
        />
        <rect className="art-stone2" x="50" y="224" width="26" height="236" />
        <rect className="art-shade" x="69" y="224" width="7" height="236" />
        <rect className="art-shade2" x="49" y="221" width="28" height="3" />
        <rect className="art-glass" x="57" y="251" width="5" height="9" />
        <rect className="art-glass" x="57" y="269" width="5" height="9" />
        <rect className="art-stone1" x="76" y="236" width="24" height="224" />
        <rect className="art-shade" x="94" y="236" width="6" height="224" />
        <rect className="art-shade2" x="75" y="233" width="26" height="3" />
        <rect className="art-glass" x="82.5" y="263" width="5" height="9" />
        <rect className="art-glass" x="82.5" y="281" width="5" height="9" />
        <rect className="art-stone1" x="99" y="211" width="22" height="249" />
        <rect className="art-shade" x="115" y="211" width="6" height="249" />
        <path className="art-glass" d="M104.5 230v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="104.5" y="256" width="5" height="9" />
        <rect className="art-stone1" x="121" y="211" width="32" height="249" />
        <rect className="art-shade" x="145" y="211" width="8" height="249" />
        <rect className="art-glass" x="130.5" y="220" width="5" height="9" />
        <path className="art-glass" d="M130.5 248v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-stone2" x="153" y="200" width="24" height="260" />
        <rect className="art-shade" x="171" y="200" width="6" height="260" />
        <path className="art-stone2" d="M157 200a6 6 0 0 1 12 0z" />
        <path className="art-glass" d="M159.5 219v-7a2.5 2.5 0 0 1 5 0v7z" />
        <path className="art-glass" d="M159.5 237v-7a2.5 2.5 0 0 1 5 0v7z" />
        <path className="art-glass" d="M159.5 255v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-stone2" x="176" y="199" width="22" height="261" />
        <rect className="art-shade" x="192" y="199" width="6" height="261" />
        <rect className="art-shade2" x="181" y="193" width="8" height="6" />
        <rect className="art-glass" x="181.5" y="208" width="5" height="9" />
        <path className="art-glass" d="M181.5 236v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="181.5" y="244" width="5" height="9" />
        <rect className="art-stone1" x="198" y="190" width="26" height="270" />
        <rect className="art-shade" x="217" y="190" width="7" height="270" />
        <rect className="art-shade2" x="203" y="184" width="8" height="6" />
        <path className="art-glass" d="M205 209v-7a2.5 2.5 0 0 1 5 0v7z" />
        <path className="art-glass" d="M205 227v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="205" y="235" width="5" height="9" />
        <rect className="art-stone2" x="224" y="183" width="32" height="277" />
        <rect className="art-shade" x="248" y="183" width="8" height="277" />
        <rect className="art-glass" x="233.5" y="192" width="5" height="9" />
        <path className="art-glass" d="M233.5 220v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-stone1" x="255" y="178" width="20" height="282" />
        <rect className="art-shade" x="270" y="178" width="5" height="282" />
        <rect className="art-shade2" x="260" y="172" width="8" height="6" />
        <path className="art-glass" d="M260 215v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-stone2" x="275" y="164" width="20" height="296" />
        <rect className="art-shade" x="290" y="164" width="5" height="296" />
        <path className="art-glass" d="M280 183v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="280" y="191" width="5" height="9" />
        <rect className="art-glass" x="280" y="209" width="5" height="9" />
        <rect className="art-stone1" x="294" y="168" width="28" height="292" />
        <rect className="art-shade" x="315" y="168" width="7" height="292" />
        <path className="art-glass" d="M302 187v-7a2.5 2.5 0 0 1 5 0v7z" />
        <path className="art-glass" d="M302 223v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-stone1" x="322" y="168" width="30" height="292" />
        <rect className="art-shade" x="344" y="168" width="8" height="292" />
        <rect className="art-glass" x="330.5" y="177" width="5" height="9" />
        <path className="art-glass" d="M330.5 205v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="330.5" y="213" width="5" height="9" />
        <rect className="art-stone2" x="352" y="176" width="30" height="284" />
        <rect className="art-shade" x="374" y="176" width="8" height="284" />
        <rect className="art-shade2" x="351" y="173" width="32" height="3" />
        <rect className="art-glass" x="360.5" y="203" width="5" height="9" />
        <rect className="art-stone1" x="382" y="178" width="26" height="282" />
        <rect className="art-shade" x="401" y="178" width="7" height="282" />
        <rect className="art-shade2" x="387" y="172" width="8" height="6" />
        <path className="art-glass" d="M389 215v-7a2.5 2.5 0 0 1 5 0v7z" />
        <rect className="art-glass" x="389" y="223" width="5" height="9" />
        <rect className="art-stone1" x="408" y="191" width="24" height="269" />
        <rect className="art-shade" x="426" y="191" width="6" height="269" />
        <path className="art-stone1" d="M412 191a6 6 0 0 1 12 0z" />
        <rect className="art-glass" x="414.5" y="200" width="5" height="9" />
        <rect className="art-glass" x="414.5" y="218" width="5" height="9" />
        <rect className="art-glass" x="414.5" y="236" width="5" height="9" />
        <path className="art-haze" d="M40 156h400v304H40z" />
        <rect className="art-stone1" x="50" y="244" width="28" height="216" />
        <rect className="art-shade" x="71" y="244" width="7" height="216" />
        <rect className="art-glass" x="58" y="271" width="5" height="9" />
        <rect className="art-glass" x="58" y="289" width="5" height="9" />
        <path className="art-tree" d="M78 221c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone1" x="78" y="251" width="30" height="209" />
        <rect className="art-shade" x="100" y="251" width="8" height="209" />
        <rect className="art-shade2" x="77" y="248" width="32" height="3" />
        <rect className="art-glass" x="86.5" y="260" width="5" height="9" />
        <rect className="art-glass" x="86.5" y="278" width="5" height="9" />
        <rect className="art-glass" x="86.5" y="296" width="5" height="9" />
        <path className="art-tree" d="M108 217c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone1" x="108" y="248" width="42" height="212" />
        <rect className="art-shade" x="139" y="248" width="11" height="212" />
        <rect className="art-glass" x="120.5" y="257" width="6" height="9" />
        <rect className="art-glass" x="120.5" y="275" width="6" height="9" />
        <path className="art-glass" d="M120.5 303v-7a3 3 0 0 1 6 0v7z" />
        <path className="art-tree" d="M150 214c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone1" x="150" y="240" width="30" height="220" />
        <rect className="art-shade" x="172" y="240" width="8" height="220" />
        <rect className="art-glass" x="158.5" y="249" width="5" height="9" />
        <rect className="art-glass" x="158.5" y="267" width="5" height="9" />
        <rect className="art-stone1" x="180" y="249" width="44" height="211" />
        <rect className="art-shade" x="213" y="249" width="11" height="211" />
        <path className="art-glass" d="M187 268v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="200" y="258" width="6" height="9" />
        <rect className="art-glass" x="187" y="276" width="6" height="9" />
        <path className="art-glass" d="M200 286v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="187" y="294" width="6" height="9" />
        <path className="art-glass" d="M200 304v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-stone0" x="224" y="239" width="42" height="221" />
        <rect className="art-shade" x="255" y="239" width="11" height="221" />
        <rect className="art-shade2" x="229" y="233" width="8" height="6" />
        <path className="art-glass" d="M236.5 258v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="236.5" y="266" width="6" height="9" />
        <rect className="art-stone0" x="266" y="254" width="38" height="206" />
        <rect className="art-shade" x="294" y="254" width="10" height="206" />
        <path className="art-stone0" d="M270 254a11 11 0 0 1 22 0z" />
        <rect className="art-glass" x="277" y="263" width="6" height="9" />
        <path className="art-glass" d="M277 291v-7a3 3 0 0 1 6 0v7z" />
        <path className="art-tree" d="M304 230c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone0" x="304" y="262" width="42" height="198" />
        <rect className="art-shade" x="335" y="262" width="11" height="198" />
        <rect className="art-glass" x="316.5" y="271" width="6" height="9" />
        <rect className="art-glass" x="316.5" y="289" width="6" height="9" />
        <rect className="art-stone0" x="345" y="255" width="30" height="205" />
        <rect className="art-shade" x="367" y="255" width="8" height="205" />
        <rect className="art-shade2" x="350" y="249" width="8" height="6" />
        <rect className="art-glass" x="353.5" y="264" width="5" height="9" />
        <rect className="art-glass" x="353.5" y="282" width="5" height="9" />
        <rect className="art-glass" x="353.5" y="300" width="5" height="9" />
        <path className="art-tree" d="M374 251c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone0" x="374" y="282" width="42" height="178" />
        <rect className="art-shade" x="405" y="282" width="11" height="178" />
        <rect className="art-glass" x="386.5" y="291" width="6" height="9" />
        <rect className="art-glass" x="386.5" y="309" width="6" height="9" />
        <path className="art-glass" d="M386.5 337v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-stone2" x="415" y="286" width="38" height="174" />
        <rect className="art-shade" x="443" y="286" width="10" height="174" />
        <rect className="art-shade2" x="420" y="280" width="8" height="6" />
        <rect className="art-glass" x="426" y="313" width="6" height="9" />
        <rect className="art-glass" x="426" y="331" width="6" height="9" />
        <path className="art-haze" d="M40 156h400v304H40z" />
        <rect className="art-stone1" x="46" y="324" width="46" height="136" />
        <rect className="art-shade" x="80" y="324" width="12" height="136" />
        <rect className="art-shade2" x="45" y="321" width="48" height="3" />
        <rect className="art-glass" x="66.7" y="333" width="6" height="9" />
        <rect className="art-glass" x="53.3" y="351" width="6" height="9" />
        <path className="art-glass" d="M66.6667 361v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="53.3" y="369" width="6" height="9" />
        <rect className="art-glass" x="66.7" y="369" width="6" height="9" />
        <rect className="art-stone2" x="92" y="336" width="38" height="124" />
        <rect className="art-shade" x="120" y="336" width="10" height="124" />
        <rect className="art-shade2" x="91" y="333" width="40" height="3" />
        <rect className="art-glass" x="103" y="363" width="6" height="9" />
        <rect className="art-glass" x="103" y="381" width="6" height="9" />
        <path className="art-tree" d="M130 314c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <rect className="art-stone0" x="130" y="317" width="58" height="143" />
        <rect className="art-shade" x="173" y="317" width="15" height="143" />
        <rect className="art-shade2" x="135" y="311" width="8" height="6" />
        <rect className="art-glass" x="156.7" y="344" width="6" height="9" />
        <rect className="art-glass" x="140.3" y="362" width="6" height="9" />
        <rect className="art-stone1" x="188" y="317" width="38" height="143" />
        <rect className="art-shade" x="216" y="317" width="10" height="143" />
        <rect className="art-shade2" x="187" y="314" width="40" height="3" />
        <rect className="art-glass" x="199" y="326" width="6" height="9" />
        <rect className="art-glass" x="199" y="344" width="6" height="9" />
        <rect className="art-glass" x="199" y="362" width="6" height="9" />
        <rect className="art-stone0" x="226" y="301" width="58" height="159" />
        <rect className="art-shade" x="269" y="301" width="15" height="159" />
        <rect className="art-shade2" x="225" y="298" width="60" height="3" />
        <rect className="art-glass" x="236.3" y="328" width="6" height="9" />
        <rect className="art-glass" x="252.7" y="328" width="6" height="9" />
        <rect className="art-glass" x="236.3" y="346" width="6" height="9" />
        <rect className="art-glass" x="252.7" y="346" width="6" height="9" />
        <rect className="art-stone2" x="283" y="306" width="60" height="154" />
        <rect className="art-shade" x="327" y="306" width="16" height="154" />
        <rect className="art-shade2" x="288" y="300" width="8" height="6" />
        <rect className="art-glass" x="293.7" y="315" width="6" height="9" />
        <rect className="art-glass" x="310.3" y="315" width="6" height="9" />
        <rect className="art-glass" x="293.7" y="351" width="6" height="9" />
        <rect className="art-glass" x="310.3" y="351" width="6" height="9" />
        <rect className="art-stone2" x="343" y="311" width="44" height="149" />
        <rect className="art-shade" x="376" y="311" width="11" height="149" />
        <path className="art-stone2" d="M347 311a13.5 13.5 0 0 1 27 0z" />
        <rect className="art-glass" x="350" y="320" width="6" height="9" />
        <path className="art-glass" d="M363 330v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="363" y="338" width="6" height="9" />
        <path className="art-glass" d="M350 366v-7a3 3 0 0 1 6 0v7z" />
        <rect className="art-glass" x="363" y="356" width="6" height="9" />
        <rect className="art-stone0" x="387" y="318" width="50" height="142" />
        <rect className="art-shade" x="424" y="318" width="13" height="142" />
        <rect className="art-shade2" x="386" y="315" width="52" height="3" />
        <rect className="art-glass" x="395.3" y="327" width="6" height="9" />
        <rect className="art-glass" x="409.7" y="327" width="6" height="9" />
        <rect className="art-glass" x="395.3" y="345" width="6" height="9" />
        <rect className="art-glass" x="409.7" y="345" width="6" height="9" />
        <rect className="art-glass" x="409.7" y="363" width="6" height="9" />
        <path className="art-tree" d="M437 297c8 14 9 30 7 60h-14c-2-30-1-46 7-60z" />
        <path className="art-bar" d="M240 60v350M50 214h380" />
      </g>
      <path
        className="art-frame"
        d="M94 400C82 330 60 252 68 164 75 86 130 50 180 63c26 7 42 23 60 23s34-16 60-23c50-13 105 23 112 101 8 88-14 166-26 236z"
      />
      {/* Window sill */}
      <rect className="art-sill" x="-1200" y="398" width="2880" height="14" />
      <rect className="art-sill2" x="-1200" y="412" width="2880" height="8" />
      {/* A cup with two toothbrushes */}
      <g transform="translate(112 340) rotate(-13)">
        <rect className="art-blue" x="-5" y="-118" width="10" height="140" rx="5" />
        <rect className="art-white" x="5" y="-116" width="13" height="32" rx="2" />
        <path className="art-bristle" d="M5-108h13M5-100h13M5-92h13" />
      </g>
      <g transform="translate(142 344) rotate(14)">
        <rect className="art-red" x="-4.500" y="-78" width="9" height="100" rx="4.500" />
        <rect className="art-white" x="-15.500" y="-76" width="11" height="23" rx="2" />
        <path className="art-bristle" d="M-15-69h11M-15-61h11" />
      </g>
      <path className="art-white" d="M92 330h70l-5 60a9 9 0 0 1-9 8h-42a9 9 0 0 1-9-8z" />
      <path className="art-shade" d="M144 330h18l-5 60a9 9 0 0 1-9 8h-10z" />
      <path className="art-blue" d="M93.500 350h67l-1 12h-65z" />
      {/* Patient files, with the plant on top */}
      <g>
        <rect className="art-file1" x="292" y="386" width="138" height="12" rx="2" />
        <rect className="art-white" x="298" y="389" width="132" height="6" />
        <rect className="art-red" x="302" y="374" width="122" height="12" rx="2" />
        <rect className="art-white" x="302" y="377" width="116" height="6" />
      </g>
      <g className="art-sway art-sway--1">
        <path className="art-stem" d="M362 336Q392 300 432 284" />
        <path
          className="art-leaf"
          transform="translate(380 317) rotate(-91) scale(0.82)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(380 317) rotate(5) scale(0.82)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(392 307) rotate(-86) scale(0.76)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(392 307) rotate(10) scale(0.76)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(405 298) rotate(-80) scale(0.7)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(405 298) rotate(16) scale(0.7)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(418 290) rotate(-75) scale(0.63)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(418 290) rotate(21) scale(0.63)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(432 284) rotate(-70) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(432 284) rotate(26) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(432 284) rotate(-22) scale(0.6)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
      </g>
      <g className="art-sway art-sway--2">
        <path className="art-stem" d="M352 334Q346 270 306 232" />
        <path
          className="art-leaf"
          transform="translate(347 304) rotate(-152) scale(0.84)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(347 304) rotate(-56) scale(0.84)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(342 288) rotate(-158) scale(0.78)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(342 288) rotate(-62) scale(0.78)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(335 272) rotate(-164) scale(0.73)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(335 272) rotate(-68) scale(0.73)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(327 257) rotate(-171) scale(0.68)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(327 257) rotate(-75) scale(0.68)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(317 244) rotate(-178) scale(0.62)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(317 244) rotate(-82) scale(0.62)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(306 232) rotate(-184) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(306 232) rotate(-88) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(306 232) rotate(-136) scale(0.6)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
      </g>
      <g className="art-sway art-sway--3">
        <path className="art-stem" d="M358 334Q366 262 392 206" />
        <path
          className="art-leaf2"
          transform="translate(362 304) rotate(-128) scale(0.85)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(362 304) rotate(-32) scale(0.85)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(366 287) rotate(-126) scale(0.8)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(366 287) rotate(-30) scale(0.8)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(370 269) rotate(-124) scale(0.75)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(370 269) rotate(-28) scale(0.75)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(374 253) rotate(-121) scale(0.71)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(374 253) rotate(-25) scale(0.71)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(380 237) rotate(-119) scale(0.66)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(380 237) rotate(-23) scale(0.66)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(385 221) rotate(-116) scale(0.62)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(385 221) rotate(-20) scale(0.62)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(392 206) rotate(-113) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf"
          transform="translate(392 206) rotate(-17) scale(0.57)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
        <path
          className="art-leaf2"
          transform="translate(392 206) rotate(-65) scale(0.6)"
          d="M0 0C10-9 24-10 34 0 24 10 10 9 0 0z"
        />
      </g>
      <path className="art-pot" d="M328 326h58l-7 42a7 7 0 0 1-7 6h-30a7 7 0 0 1-7-6z" />
      <path className="art-shade" d="M368 326h18l-7 42a7 7 0 0 1-7 6h-11z" />
      <rect className="art-pot" x="323" y="320" width="68" height="12" rx="3" />
    </svg>
  );
}
