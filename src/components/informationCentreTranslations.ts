export type InformationLanguage = 'en' | 'sw' | 'lg';

type LocalArticle = {
  title: string;
  summary: string;
  sections: { heading: string; body: string[] }[];
};

export const languageNames: Record<InformationLanguage, string> = {
  en: 'English',
  sw: 'Kiswahili',
  lg: 'Luganda'
};

export const uiText: Record<InformationLanguage, Record<string, string>> = {
  en: {
    back: 'Back to marketplace', centre: 'Information Centre', allTopics: 'All help topics', all: 'All topics',
    official: 'Official Kumpi Market Uganda information', help: 'Help, safety and support',
    officialHelp: 'Official help and information', intro: 'Find clear information about buying, selling, accounts, payments, business verification, safety and support. Learn what Kumpi Market Uganda does—and what buyers and sellers must arrange themselves.',
    search: 'Search help articles and topics', searchFaq: 'Search questions', results: 'Search results', browse: 'Browse by topic',
    choose: 'Choose a section to find relevant guidance.', faqs: 'Frequently asked questions',
    faqIntro: 'Quick answers to common questions about using Kumpi Market Uganda.', contact: 'Contact official support',
    response: 'Support responses may take 24 hours or longer, sometimes around 3–4 business days. This is an estimate, not a guaranteed deadline.',
    safety: 'Important safety reminder', safetyText: 'Never share your password, wallet PIN, OTP or verification code. Kumpi Market Uganda is a marketplace connecting users; buyers and sellers arrange transactions and delivery directly.',
    readSafety: 'Read safety guidance', email: 'Email support', whatsapp: 'WhatsApp support', stillHelp: 'Still need help?',
    contactText: 'Contact the official Kumpi Market Uganda support team. Never send your password, wallet PIN or verification codes.',
    feedbackTitle: 'Was this information helpful?', feedbackIntro: 'No account or name is requested. A temporary hashed network identifier helps limit abuse. Please do not include personal, password or payment information.',
    yes: 'Yes, helpful', no: 'No, not helpful', optional: 'Optional comment', comment: 'Tell us what could be clearer (maximum 1,000 characters).',
    send: 'Send feedback', sending: 'Sending…', thanks: 'Thank you. Your feedback has been received.',
    error: 'Feedback could not be saved. Please try again later.', noResults: 'No matching articles. Try another search or contact support.',
    guides: 'guide(s)', topics: 'topic(s)', share: 'Share / copy link', copied: 'Link copied', readGuidelines: 'Read the full Community Guidelines',
    footer: 'Information Centre', marketplace: 'Marketplace', terms: 'Terms & Conditions', privacy: 'Privacy Policy'
  },
  sw: {
    back: 'Rudi sokoni', centre: 'Kituo cha Taarifa', allTopics: 'Mada zote za msaada', all: 'Mada zote',
    official: 'Taarifa rasmi za Kumpi Market Uganda', help: 'Msaada, usalama na taarifa',
    officialHelp: 'Msaada na taarifa rasmi', intro: 'Pata maelezo kuhusu kununua, kuuza, akaunti, malipo, uthibitishaji wa biashara, usalama na msaada. Fahamu huduma zinazotolewa na Kumpi Market Uganda na mambo ambayo wanunuzi na wauzaji wanapaswa kupanga wenyewe.',
    search: 'Tafuta makala na mada za msaada', searchFaq: 'Tafuta maswali', results: 'Matokeo ya utafutaji', browse: 'Vinjari kwa mada',
    choose: 'Chagua sehemu ili kupata mwongozo unaohitajika.', faqs: 'Maswali yanayoulizwa mara kwa mara',
    faqIntro: 'Majibu mafupi kwa maswali ya kawaida kuhusu kutumia Kumpi Market Uganda.', contact: 'Wasiliana na huduma rasmi kwa wateja',
    response: 'Jibu la huduma kwa wateja linaweza kuchukua saa 24 au zaidi, na wakati mwingine takribani siku 3–4 za kazi. Huu ni muda wa makadirio, si ahadi.',
    safety: 'Kumbusho muhimu la usalama', safetyText: 'Usimpe mtu yeyote nenosiri lako, PIN ya pochi, OTP au msimbo wa uthibitishaji. Kumpi Market Uganda huwaunganisha watumiaji; mnunuzi na muuzaji hupanga malipo na uwasilishaji wao wenyewe.',
    readSafety: 'Soma mwongozo wa usalama', email: 'Tuma barua pepe kwa msaada', whatsapp: 'Msaada wa WhatsApp', stillHelp: 'Unahitaji msaada zaidi?',
    contactText: 'Wasiliana na timu rasmi ya msaada ya Kumpi Market Uganda. Usitume nenosiri, PIN ya pochi au misimbo ya uthibitishaji.',
    feedbackTitle: 'Je, taarifa hizi zimekusaidia?', feedbackIntro: 'Hatuombi akaunti wala jina. Kitambulisho cha muda kilichofichwa hutumika kupunguza matumizi mabaya. Usiweke taarifa binafsi, nenosiri au za malipo.',
    yes: 'Ndiyo, zimesaidia', no: 'Hapana, hazijasaidia', optional: 'Maoni ya hiari', comment: 'Eleza sehemu inayohitaji kufafanuliwa (herufi zisizozidi 1,000).',
    send: 'Tuma maoni', sending: 'Inatuma…', thanks: 'Asante. Tumepokea maoni yako.',
    error: 'Maoni hayakuweza kuhifadhiwa. Tafadhali jaribu tena baadaye.', noResults: 'Hakuna makala inayolingana. Jaribu kutafuta tena au wasiliana na huduma kwa wateja.',
    guides: 'mwongozo', topics: 'mada', share: 'Shiriki / nakili kiungo', copied: 'Kiungo kimenakiliwa', readGuidelines: 'Soma Mwongozo kamili wa Jumuiya',
    footer: 'Kituo cha Taarifa', marketplace: 'Soko', terms: 'Sheria na Masharti', privacy: 'Sera ya Faragha'
  },
  lg: {
    back: 'Ddayo ku katale', centre: 'Ekifo ky’Amawulire', allTopics: 'Emitwe gyonna egy’obuyambi', all: 'Emitwe gyonna',
    official: 'Amawulire amatongole aga Kumpi Market Uganda', help: 'Obuyambi, obukuumi n’amawulire',
    officialHelp: 'Obuyambi n’amawulire amatongole', intro: 'Funa amawulire agategeerekeka ku kugula, okutunda, akawunti, okusasula, okukakasa bizinensi, obukuumi n’obuyambi. Yiga Kumpi Market Uganda by’ekola n’ebyo abaguzi n’abatunzi bye balina okutegeka bokka.',
    search: 'Noonya ebiwandiiko n’emitwe gy’obuyambi', searchFaq: 'Noonya ebibuuzo', results: 'Ebivudde mu kunoonya', browse: 'Laba ng’emitwe',
    choose: 'Londawo ekitundu ofune obulagirizi obukwetaagisa.', faqs: 'Ebibuuzo ebibuuzibwa ennyo',
    faqIntro: 'Eby’okuddamu ebimpi ku bibuuzo ebya bulijjo ebikwata ku Kumpi Market Uganda.', contact: 'Tuukirira obuyambi obutongole',
    response: 'Okuddamu okuva mu buyambi kuyinza okutwala essaawa 24 oba okusingawo, oluusi ennaku z’emirimu 3–4. Kino kuteebereza, si kisuubizo.',
    safety: 'Okujjukiza okw’obukuumi', safetyText: 'Towa muntu yenna kyama kya kuyingira, PIN ya waleti, OTP oba koodi y’okukakasa. Kumpi Market Uganda egatta abakozesa; omuguzi n’omutunzi be bategeka okusasula n’okutuusa ebintu.',
    readSafety: 'Soma obulagirizi bw’obukuumi', email: 'Email y’obuyambi', whatsapp: 'Obuyambi ku WhatsApp', stillHelp: 'Wakyetaaga obuyambi?',
    contactText: 'Tuukirira ttiimu y’obuyambi entongole eya Kumpi Market Uganda. Totuma kyama kya kuyingira, PIN ya waleti oba koodi z’okukakasa.',
    feedbackTitle: 'Amawulire gano gakuyambye?', feedbackIntro: 'Tetukusaba akawunti oba erinnya. Ekiraga eky’ekiseera ekikwekeddwa kiyamba okukendeeza ku kukozesa obubi. Toyingizaamu mawulire go ag’ekyama, password oba ag’okusasula.',
    yes: 'Yee, gayambye', no: 'Nedda, tegayambye', optional: 'Endowooza ey’okwesalirawo', comment: 'Tubuulire ekirina okunnyonnyolwa obulungi (ennukuta ezitakka wansi wa 1,000).',
    send: 'Weereza endowooza', sending: 'Weereza…', thanks: 'Weebale. Tufunye endowooza yo.',
    error: 'Endowooza tesobose kuterekebwa. Ddamu ogezeeko oluvannyuma.', noResults: 'Tewali kiwandiiko kikwatagana. Gezaako okunoonya nate oba tuukirira obuyambi.',
    guides: 'obulagirizi', topics: 'emitwe', share: 'Gabana / koppa akakwate', copied: 'Akakwate kakoppeddwa', readGuidelines: 'Soma amateeka gonna ag’ekitundu',
    footer: 'Ekifo ky’Amawulire', marketplace: 'Akataale', terms: 'Amateeka n’Obukwakkulizo', privacy: 'Enkola y’Ebyama'
  }
};

export const categoryLabels: Record<InformationLanguage, Record<string, string>> = {
  en: {
    about:'About Kumpi Market Uganda','how-it-works':'How it works',accounts:'Accounts',buying:'Buying',selling:'Selling',
    packages:'Packages & payments','business-verification':'Business verification',delivery:'Delivery & collection',
    safety:'Safety & reporting',guidelines:'Community Guidelines',appeals:'Removals & appeals',ambassador:'Ambassador Programme',
    privacy:'Privacy & account requests',contact:'Contact support'
  },
  sw: {
    about:'Kuhusu Kumpi Market Uganda','how-it-works':'Jinsi inavyofanya kazi',accounts:'Akaunti',buying:'Kununua',selling:'Kuuza',
    packages:'Vifurushi na malipo','business-verification':'Uthibitishaji wa biashara',delivery:'Uwasilishaji na kuchukua bidhaa',
    safety:'Usalama na kuripoti',guidelines:'Mwongozo wa Jumuiya',appeals:'Kuondolewa kwa matangazo na rufaa',ambassador:'Mpango wa Mabalozi',
    privacy:'Faragha na maombi ya akaunti',contact:'Wasiliana na msaada'
  },
  lg: {
    about:'Ebifa ku Kumpi Market Uganda','how-it-works':'Engeri gye kikolamu',accounts:'Akawunti',buying:'Okugula',selling:'Okutunda',
    packages:'Pulogula n’okusasula','business-verification':'Okukakasa bizinensi',delivery:'Okutuusa n’okwefunira ebintu',
    safety:'Obukuumi n’okuloopa',guidelines:'Amateeka g’Ekitundu',appeals:'Okuggyawo ebiwandiiko n’okusaba okwetegerezebwa',ambassador:'Pulogula y’Ababaka',
    privacy:'Ebyama n’okusaba ku akawunti',contact:'Tuukirira obuyambi'
  }
};

// Each translation keeps the same article order and section structure as the English source.
export const articleTranslations: Record<Exclude<InformationLanguage, 'en'>, Record<string, LocalArticle>> = {
  sw: {
    'about-kumpi-market-uganda': { title:'Kuhusu Kumpi Market Uganda', summary:'Kumpi Market Uganda ni nini, inawasaidia watu kufanya nini na mambo ambayo haiyaahidi.', sections:[
      {heading:'Soko la kuwaunganisha watu moja kwa moja',body:['Kumpi Market Uganda ni soko la matangazo mtandaoni linalowasaidia watu kugundua bidhaa na huduma zinazotangazwa nchini Uganda na kuwasiliana moja kwa moja na watangazaji.','Kauli yetu ni rahisi: Nunua na Uuze. Unganika. Endelea. Wanunuzi na wauzaji huwasiliana na kukubaliana moja kwa moja kuhusu masharti ya biashara.']},
      {heading:'Mambo ambayo Kumpi Market Uganda haidai',body:['Kumpi Market Uganda si lazima iwe muuzaji, mnunuzi, mshikiliaji wa malipo, kampuni ya usafirishaji au mdhamini wa biashara kati ya watumiaji. Beji ya akaunti si dhamana kwamba biashara haina hatari.','Soko hili lilianza kama mradi mwaka 2026. Taarifa hizi hazimaanishi kuwa kuna usajili au cheti fulani cha kampuni.']}
    ]},
    'how-kumpi-works': {title:'Jinsi Kumpi Market Uganda inavyofanya kazi',summary:'Mwongozo wa kutafuta matangazo, kuwasiliana na watangazaji na kuchapisha tangazo.',sections:[
      {heading:'Kwa wanunuzi',body:['Vinjari matangazo ya umma, soma maelezo na picha, kisha wasiliana na mtangazaji kupitia njia zilizoonyeshwa kwenye tangazo.','Uliza maswali, hakiki maelezo muhimu na mkubaliane na muuzaji kuhusu bei, malipo, kuchukua au kuwasilisha bidhaa kabla ya kuendelea.']},
      {heading:'Kwa wauzaji',body:['Fungua akaunti, chagua chaguo la tangazo linalopatikana kwenye jukwaa na ufuate maelekezo ya kuchapisha tangazo.','Hakikisha tangazo ni sahihi na la sasa. Jibu maswali kwa ukweli na sasisha au ondoa taarifa zilizopitwa na wakati.']},
      {heading:'Miamala ya moja kwa moja',body:['Kumpi Market Uganda huwaunganisha watu. Isipokuwa huduma maalumu imeelezwa wazi kwenye jukwaa, mnunuzi na muuzaji hupanga biashara moja kwa moja.']}
    ]},
    'accounts-and-registration': {title:'Akaunti na usajili',summary:'Elewa Akaunti ya Kawaida na Akaunti ya Biashara na jinsi ya kufikia akaunti yako.',sections:[
      {heading:'Chagua aina sahihi ya akaunti',body:['Akaunti ya Kawaida ni ya mtu binafsi. Akaunti ya Biashara ni ya biashara inayotangaza kupitia Kumpi Market Uganda na inaweza kukaguliwa kwa uthibitishaji.','Akaunti ya Biashara haithibitishwi moja kwa moja. Beji ya Biashara Iliyothibitishwa huonyeshwa tu baada ya akaunti kufaulu ukaguzi wa Kumpi Market Uganda.','Usifungue akaunti nyingi ili kukwepa vikwazo au kuficha utambulisho wa mtangazaji.']},
      {heading:'Kuingia na usalama wa akaunti',body:['Tumia njia ya kuingia inayoonyeshwa kwenye tovuti rasmi ya Kumpi Market Uganda. Linda barua pepe na kifaa chako.','Usimpe mtu nenosiri, PIN ya pochi, OTP, msimbo wa uthibitishaji au kiungo cha kuingia—hata mtu anayejifanya kuwa mhudumu wa msaada.']},
      {heading:'Msaada wa kufikia akaunti',body:['Ukishindwa kufikia akaunti, tumia njia za kurejesha akaunti zinazoonyeshwa kwenye ukurasa wa kuingia. Bado ukihitaji msaada, wasiliana na huduma rasmi.']}
    ]},
    'buying-safely': {title:'Kununua kwa usalama kwenye Kumpi Market Uganda',summary:'Mambo ya kukagua kabla ya kulipia bidhaa au huduma.',sections:[
      {heading:'Kagua ofa',body:['Soma tangazo lote, linganisha maelezo na uliza mtangazaji maswali yaliyo wazi. Omba picha za sasa au uthibitisho mwingine unaofaa.','Kwa bidhaa za thamani kubwa, zikague ana kwa ana inapowezekana na hakiki umiliki, hali, sifa na nyaraka kabla ya kulipa.']},
      {heading:'Linda pesa na taarifa zako',body:['Kuwa mwangalifu unaposhinikizwa, unapopewa ofa zisizo za kawaida, unapoombwa kulipa mapema au kufungua viungo vinavyotiliwa shaka.','Usishiriki nenosiri, PIN ya pochi, OTP au misimbo ya uthibitishaji. Tumia njia za malipo unazoelewa na hakiki mpokeaji na kiasi kabla ya kuidhinisha malipo.']},
      {heading:'Kubalianeni wazi',body:['Thibitisha bei ya mwisho, njia ya malipo, namna ya kuchukua au kuwasilisha bidhaa na wajibu wa kila upande kabla ya kukamilisha biashara.','Ofta au akaunti ikionekana kuwa ya kutia shaka, ripoti kupitia jukwaa na usiendelee hadi uwe na uhakika.']}
    ]},
    'selling-and-managing-listings': {title:'Kuuza na kusimamia matangazo',summary:'Tengeneza matangazo yaliyo wazi na uhakikishe ni sahihi.',sections:[
      {heading:'Tengeneza tangazo lililo wazi',body:['Tumia kichwa sahihi, maelezo ya kweli, kategoria inayofaa, bei halisi na picha zinazoonyesha bidhaa au huduma yenyewe.','Usichapishe madai ya kupotosha, matangazo yanayojirudia, maudhui yaliyokatazwa au maudhui ambayo huna haki ya kutangaza.']},
      {heading:'Sasisha matangazo',body:['Kagua matangazo na usasishe upatikanaji, bei au hali ya bidhaa inapobadilika. Tumia vidhibiti vya akaunti kuhariri, kuongeza muda au kuondoa tangazo.','Kuonekana kwa tangazo na ruhusa ya kuchapisha hutegemea kifurushi na masharti yanayoonyeshwa kwenye jukwaa.']},
      {heading:'Fuata sheria',body:['Kununua nafasi ya tangazo hakukupi ruhusa ya kuvunja Mwongozo wa Jumuiya. Kumpi Market Uganda inaweza kuondoa maudhui yanayokiuka sheria na kuwajulisha watumiaji sababu.']}
    ]},
    'listing-packages-and-payments': {title:'Vifurushi vya matangazo na malipo',summary:'Mahali pa kuona masharti ya vifurushi na njia za pesa kwa simu zinazokubaliwa.',sections:[
      {heading:'Angalia maelezo ya sasa ya kifurushi',body:['Vifurushi, bei, muda, mipaka na masharti huonyeshwa kwenye jukwaa la Kumpi Market Uganda. Kagua taarifa za sasa kabla ya kununua; usitegemee picha za zamani au ujumbe wa bei za zamani.','Kifurushi hakibatilishi Mwongozo wa Jumuiya. Matangazo lazima yafuate sheria na yanaweza kuondolewa yakikiuka.']},
      {heading:'Njia za malipo',body:['Jukwaa kwa sasa linaunga mkono MTN Mobile Money na Airtel Money kwa malipo husika ya vifurushi. Fuata maelekezo rasmi na hakiki kiasi kabla ya kuidhinisha.','Usimpe mtu PIN ya simu, PIN ya pochi, OTP au msimbo wa uthibitishaji. Huduma ya Kumpi Market Uganda haihitaji siri hizi.']},
      {heading:'Maswali kuhusu malipo',body:['Malipo yakichelewa au hali yake haieleweki, kagua hali ya muamala kwenye jukwaa na wasiliana na msaada ukiwa na kumbukumbu ya muamala. Usilipe tena kwa sababu tu ukurasa unachelewa kusasishwa.']}
    ]},
    'business-account-verification': {title:'Uthibitishaji wa Akaunti ya Biashara',summary:'Jinsi Kumpi Market Uganda hukagua Akaunti za Biashara na maana ya beji.',sections:[
      {heading:'Kumpi Market Uganda ndiyo hufanya ukaguzi',body:['Uthibitishaji wa Akaunti ya Biashara hufanywa na Kumpi Market Uganda. Google haiwathibitishi wauzaji wa Kumpi Market Uganda wala kutoa Beji ya Biashara Iliyothibitishwa.','Inapofaa au inapohitajika, Kumpi Market Uganda inaweza kuomba nyaraka za usajili wa biashara au nyaraka nyingine zinazohusika kwa ukaguzi.']},
      {heading:'Maana ya beji',body:['Biashara zilizofaulu mchakato wa uthibitishaji wa Kumpi Market Uganda pekee ndizo zinaweza kuonyesha Beji ya Biashara Iliyothibitishwa.','Beji inaonyesha kuwa akaunti imefaulu ukaguzi wa biashara. Si dhamana ya ubora wa bidhaa, uwasilishaji, usalama wa malipo au matokeo ya muamala. Wanunuzi wanapaswa kufanya ukaguzi wao wenyewe.']}
    ]},
    'delivery-and-collection': {title:'Uwasilishaji na kuchukua bidhaa',summary:'Nani hupanga uwasilishaji, kuchukua bidhaa, gharama na muda.',sections:[
      {heading:'Mipango hufanywa moja kwa moja',body:['Kumpi Market Uganda kwa sasa haiendeshi, haigawi wala kudhamini waendesha usafirishaji au kampuni za courier.','Mnunuzi na muuzaji wanapaswa kukubaliana moja kwa moja kuhusu kuchukua au kuwasilisha bidhaa, njia, gharama, muda na wajibu wa kila mmoja.']},
      {heading:'Kabla ya kukabidhi pesa au bidhaa',body:['Thibitisha maelezo ya uwasilishaji au uchukuaji na mhusika mwingine. Kwa uchukuaji, chagua sehemu salama ya kukutana na kagua bidhaa kabla ya kulipa inapowezekana.','Usidhani kuwa Kumpi Market Uganda inatoa huduma ya usafirishaji isipokuwa jukwaa litangaze huduma hiyo wazi baadaye.']}
    ]},
    'safety-scams-and-reporting': {title:'Usalama, ulaghai na kuripoti',summary:'Tambua ishara za hatari na uripoti matangazo au akaunti zinazotia shaka.',sections:[
      {heading:'Ishara za hatari',body:['Kuwa mwangalifu na shinikizo la kulipa mapema, maelezo yasiyolingana ya muuzaji, picha zilizonakiliwa, bei zisizoaminika, viungo vya kutia shaka na maombi ya siri za akaunti.','Usitume nenosiri, PIN ya pochi, OTP au msimbo wa uthibitishaji kwa mtu mwingine.']},
      {heading:'Ripoti ndani ya jukwaa',body:['Tumia kipengele cha kuripoti kwenye tangazo au akaunti husika. Toa taarifa wazi na za kweli zitakazosaidia Kumpi Market Uganda kuelewa tatizo.','Usichapishe nyaraka binafsi, taarifa za malipo au taarifa nyeti za mtu mwingine kwenye maoni ya umma.']},
      {heading:'Ukaguzi na hatua',body:['Kumpi Market Uganda hukagua ripoti na inaweza kuchukua hatua chini ya Mwongozo wa Jumuiya. Muda wa ukaguzi hutofautiana; hakuna muda maalumu wa kutatua unaoahidiwa.']}
    ]},
    'community-guidelines': {title:'Mwongozo wa Jumuiya',summary:'Viwango vinavyotumika kwa matangazo na shughuli za soko.',sections:[
      {heading:'Fuata sheria zilizochapishwa',body:['Watumiaji wote lazima wafuate Mwongozo wa Jumuiya na Sheria na Masharti ya Kumpi Market Uganda. Matangazo yanapaswa kuwa halali, sahihi, yanayofaa na yenye heshima.','Usichapishe bidhaa zilizokatazwa, ofa za ulaghai, madai ya kupotosha, matusi, taka za matangazo au maudhui yanayokiuka haki za wengine.']},
      {heading:'Soma mwongozo kamili',body:['Ukurasa maalumu wa Mwongozo wa Jumuiya una sheria za kina na mahitaji kuhusu maudhui yaliyokatazwa. Usome kabla ya kuchapisha tangazo au unapokuwa na shaka.']}
    ]},
    'listing-removals-suspensions-and-appeals': {title:'Kuondolewa kwa matangazo, kusimamishwa na rufaa',summary:'Kinachotokea maudhui au akaunti inapowekewa kizuizi na jinsi ya kukata rufaa.',sections:[
      {heading:'Kumpi Market Uganda inapochukua hatua',body:['Kumpi Market Uganda inaweza kuondoa tangazo au kuzuia akaunti ikigundua uvunjaji wa sheria au hatari ya usalama. Kununua kifurushi hakuzuii tangazo lisilofuata sheria kuondolewa.','Kumpi Market Uganda huwajulisha watumiaji walioathirika na kueleza sababu ya kuondolewa kwa tangazo au kusimamishwa kwa akaunti.']},
      {heading:'Wasilisha rufaa',body:['Akaunti yako ikisimamishwa, tumia kipengele cha rufaa ndani ya akaunti. Eleza kwa nini unaamini uamuzi haukuwa sahihi na uweke taarifa zinazohusika.','Kwa tangazo lililoondolewa, unaweza kuomba ukaguzi kupitia huduma kwa wateja. Usiweke nenosiri, PIN ya pochi, OTP au misimbo ya uthibitishaji kwenye rufaa.']}
    ]},
    'ambassador-programme': {title:'Mpango wa Mabalozi',summary:'Jinsi rufaa za moja kwa moja na kamisheni za mabalozi zinavyofanya kazi.',sections:[
      {heading:'Rufaa za moja kwa moja',body:['Mpango wa Mabalozi wa Kumpi Market Uganda hulipa kwa shughuli zinazostahili kutoka kwa watu uliowaalika moja kwa moja, kulingana na masharti ya mpango na asilimia ya kamisheni iliyowekwa.','Mpango ni wa ngazi moja: balozi anaweza kupata kamisheni kwa ununuzi unaostahili wa vifurushi unaofanywa na watu aliowaalika moja kwa moja. Hauendelei kwa watu walioalikwa na hao.']},
      {heading:'Pochi na kutoa fedha',body:['Kamisheni zinazostahili huonekana kwenye pochi ya balozi. Maombi ya kutoa fedha hufuata sheria, ukaguzi na taratibu za sasa za mpango.','Kagua taarifa za sasa kwenye dashibodi. Usidhani kuwa fedha zitatolewa papo hapo au kwa uhakika kabla ya kuchakatwa.']}
    ]},
    'privacy-and-account-requests': {title:'Faragha na maombi ya akaunti',summary:'Jinsi ya kuwasiliana na Kumpi Market Uganda kuhusu taarifa binafsi na kufuta akaunti.',sections:[
      {heading:'Tumia vidhibiti vya akaunti vilivyopo',body:['Tumia chaguo la faragha au akaunti lililopo kwenye jukwaa kuwasilisha ombi. Unaweza pia kuwasiliana na msaada rasmi kuhusu akaunti au taarifa zako.','Kumpi Market Uganda haitoi muda maalumu usiothibitishwa wa kukamilisha ufutaji au maombi mengine ya data. Ushughulikiaji hutegemea aina ya ombi na masharti yanayotumika.']},
      {heading:'Weka siri za akaunti kuwa za faragha',body:['Usitume nenosiri, PIN ya pochi, OTP au misimbo ya uthibitishaji kwa huduma kwa wateja. Toa taarifa zinazohitajika tu kuelewa ombi lako.']}
    ]},
    'contact-support': {title:'Wasiliana na huduma ya Kumpi Market Uganda',summary:'Njia rasmi za msaada na muda unaotarajiwa wa majibu.',sections:[
      {heading:'Mawasiliano rasmi ya msaada',body:['Barua pepe: support@kumpimarketuganda.com','Simu na WhatsApp: +256 794364548','Hizi ndizo njia rasmi za msaada zilizochapishwa na Kumpi Market Uganda. Zitumie kwa msaada wa akaunti, tangazo, malipo au tatizo la jukwaa.']},
      {heading:'Muda wa majibu',body:['Jibu linaweza kuchukua saa 24 au zaidi, na wakati mwingine takribani siku 3–4 za kazi. Huu ni muda wa makadirio, si ahadi ya kujibu au kutatua tatizo.','Kwa matangazo au akaunti zinazotia shaka, tumia pia kipengele cha kuripoti ndani ya jukwaa.']},
      {heading:'Linda akaunti yako',body:['Huduma kwa wateja haitahitaji nenosiri, PIN ya pochi, OTP au msimbo wa uthibitishaji. Usishiriki taarifa hizi na mtu yeyote.']}
    ]}
  },
  lg: {
    'about-kumpi-market-uganda': {title:'Ebifa ku Kumpi Market Uganda',summary:'Kumpi Market Uganda kye ki, engeri gye kiyambamu abantu n’ebyo kye kitasuubiza.',sections:[
      {heading:'Akataale akagatta abantu butereevu',body:['Kumpi Market Uganda katale ka ku mutimbagano akayamba abantu okuzuula ebintu n’obuweereza obutundibwa mu Uganda n’okutuukirira abatunzi butereevu.','Obubaka bwaffe bwangu: Gula era Otunde. Yunga. Kula. Abaguzi n’abatunzi boogera ne bakkaanya ku nsonga z’obusuubuzi bokka.']},
      {heading:'Ebyo Kumpi Market Uganda by’eteyita',body:['Kumpi Market Uganda si yeetaba mu buli nkolagana ng’omutunzi, omuguzi, omukuumi w’ensimbi, kampuni etwala ebintu oba omuvunaanyizibwa ku nkolagana y’abakozesa. Akabonero k’akawunti tekakakasa nti obusuubuzi tebulina bulabe.','Akataale kano kaatandika nga pulojekiti mu 2026. Amawulire gano tegategeeza nti waliwo okuwandiisibwa kwa kampuni oba satifikeeti ey’enjawulo.']}
    ]},
    'how-kumpi-works': {title:'Engeri Kumpi Market Uganda gye kikolamu',summary:'Obulagirizi obwangu obw’okunoonya amatangazo, okutuukirira abatunzi n’okuteeka ekirango.',sections:[
      {heading:'Abaguzi',body:['Noonya ebitangaziddwa, soma ebikwata ku kintu n’ebifaananyi, oluvannyuma tuukirira omutunzi ng’okozesa engeri eziri ku kirango.','Buuza ebibuuzo, kakasa ebikulu era mukkaanye n’omutunzi ku bbeeyi, okusasula, okwefunira oba okutuusa ekintu nga tonnaba kukola kusalawo.']},
      {heading:'Abatunzi',body:['Kola akawunti, londa enkola y’ekirango eriwo ku mukutu era ogoberere ebiragiro okuteeka ekirango.','Kakasa nti ekirango kituufu era kya kiseera kino. Ddamu ebibuuzo mu mazima era otereeze oba oggyewo amawulire agakyuse.']},
      {heading:'Obusuubuzi obukolebwa butereevu',body:['Kumpi Market Uganda eyamba abantu okufuna bannaabwe. Singa empeereza ey’enjawulo teweereddwa mu bulambulukufu ku mukutu, omuguzi n’omutunzi be bategeka obusuubuzi bwabwe.']}
    ]},
    'accounts-and-registration': {title:'Akawunti n’okwewandiisa',summary:'Tegeera Akawunti ey’Bulijjo n’Akawunti ya Bizinensi n’engeri y’okuyingira mu akawunti yo.',sections:[
      {heading:'Londa ekika ky’akawunti ekituufu',body:['Akawunti ey’Bulijjo ya muntu kinnoomu. Akawunti ya Bizinensi ya bizinensi etunda ku Kumpi Market Uganda era eyinza okwekebejjebwa.','Akawunti ya Bizinensi tefunira kukakasibwa mu ngeri ey’otoma. Akabonero ka Bizinensi Akakakasiddwa kafunibwa akawunti ezimala okwekebejjebwa kwa Kumpi Market Uganda.','Tokola akawunti nnyingi kwewala bibonerezo oba okukweka ani ateeka ekirango.']},
      {heading:'Okuyingira n’obukuumi bw’akawunti',body:['Kozesa enkola ey’okuyingira eragibwa ku mukutu omutongole ogwa Kumpi Market Uganda. Kuuma email yo n’ekyuma kyo nga bya bukuumi.','Towa muntu yenna password, PIN ya waleti, OTP, koodi y’okukakasa oba link ey’okuyingira—ne bw’aba yeeyita omukozi w’obuyambi.']},
      {heading:'Obuyambi bw’okuyingira mu akawunti',body:['Bw’otoyinza kuyingira, kozesa enkola ez’okuzzaawo akawunti eziri ku lupapula lw’okuyingira. Bw’oba weetaaga obuyambi obulala, tuukirira obuyambi obutongole.']}
    ]},
    'buying-safely': {title:'Okugula mu ngeri ey’obukuumi ku Kumpi Market Uganda',summary:'Ebintu by’olina okukebera nga tonnasasula kintu oba mpeereza.',sections:[
      {heading:'Kebera ekirabo',body:['Soma ekirango kyonna, geraageranya ebikwata ku kintu era buuza omuteeka ekirango ebibuuzo ebitegeerekeka. Saba ebifaananyi ebipya oba obukakafu obulala obusaanidde.','Ku bintu eby’omuwendo, bikebereko nga oliwo bwe kiba kisoboka era kakasa obwannannyini, embeera, ebikwata ku kintu n’empapula ezetaagisa nga tonnasasula.']},
      {heading:'Kuuma ssente n’amawulire go',body:['Beera mwegendereza singa bakukaka, bakuwa ekirabo ekirabika ng’ekitatuufu, bakusaba okusasula nga bukyali oba okukozesa link eziteeberezebwa.','Togabana password, PIN ya waleti, OTP oba koodi z’okukakasa. Kozesa enkola z’okusasula z’omanyi era kakasa afuna ssente n’omuwendo nga tonnakiriza kusasula.']},
      {heading:'Mukkaanye bulungi',body:['Kakasa bbeeyi esembayo, enkola y’okusasula, engeri y’okwefunira oba okutuusa ekintu n’obuvunaanyizibwa bwa buli omu nga tonnamaliriza nkolagana.','Ekirabo oba akawunti bwe birabika ng’ebiteeberezebwa, loopa ng’okozesa ekifo eky’okuloopa ku mukutu era togendayo mu maaso nga tonnakakasa.']}
    ]},
    'selling-and-managing-listings': {title:'Okutunda n’okuddukanya ebirango',summary:'Teekawo ebitangaziddwa ebitegeerekeka era obikuume nga bituufu.',sections:[
      {heading:'Teekawo ekirango ekitegeerekeka',body:['Kozesa omutwe omutuufu, ennyinyonnyola ey’amazima, ekika ekituufu, bbeeyi esaanidde n’ebifaananyi ebiraga ekintu oba empeereza yennyini.','Toteeka bigambo bya bulimba, birango biddiŋŋana, bintu ebikugiddwa oba ebintu by’olina eddembe okutangaza.']},
      {heading:'Kuuma ebirango nga bipya',body:['Kebera ebirango byo era otereeze amawulire singa ekintu tekikyaliwo, bbeeyi ekyuse oba embeera ekyuse. Kozesa ebikozesebwa mu akawunti okukyusa, okwongezaayo oba okuggyawo ekirango.','Okulabika kw’ekirango n’eddembe ly’okuteeka ebipya bisinziira ku pulogula n’obukwakkulizo obulabibwa ku mukutu.']},
      {heading:'Goberera amateeka',body:['Okugula ekifo ky’ekirango tekikuwonya kugoberera Mateeka g’Ekitundu. Kumpi Market Uganda eyinza okuggyawo ebirimu ebimenya amateeka era n’etegeeza omukozesa ensonga.']}
    ]},
    'listing-packages-and-payments': {title:'Pulogula z’ebirango n’okusasula',summary:'Wa osobola okulabira ebikwata ku pulogula n’engeri z’okusasula ku ssimu ezikkirizibwa.',sections:[
      {heading:'Kebera ebikwata ku pulogula ebiriwo kati',body:['Pulogula z’ebirango, emiwendo, obudde, ekkomo n’obukwakkulizo biragibwa ku mukutu gwa Kumpi Market Uganda. Kebera amawulire agaliwo kati nga tonnagula; teweesiga bifaananyi bya dda oba bubaka obw’emisoso egy’edda.','Pulogula teggyaawo Mateeka g’Ekitundu. Ebirango birina okugoberera amateeka era biyinza okuggyibwawo singa bigamenya.']},
      {heading:'Engeri z’okusasula',body:['Omukutu gukozesa MTN Mobile Money ne Airtel Money mu kusasula pulogula ezikwatibwako. Goberera ebiragiro ebiri ku mukutu omutongole era kakasa omuwendo nga tonnakiriza.','Towa muntu PIN ya mobile money, PIN ya waleti, OTP oba koodi y’okukakasa. Abakozi ba Kumpi Market Uganda tebeetaaga byama bino.']},
      {heading:'Ebibuuzo ku kusasula',body:['Singa okusasula kulwawo oba embeera yaakwo tetegerekeka, kebera embeera y’obutundutundu ku mukutu era otuukirire obuyambi ng’olina nnamba y’obutundutundu. Tosasula omulundi ogwokubiri olw’okuba olupapula lulwawo okuggya bupya.']}
    ]},
    'business-account-verification': {title:'Okukakasa Akawunti ya Bizinensi',summary:'Engeri Kumpi Market Uganda gye kebeera akawunti za bizinensi n’amakulu g’akabonero.',sections:[
      {heading:'Kumpi Market Uganda yeekola okukebera',body:['Okukakasa Akawunti ya Bizinensi kukolebwa Kumpi Market Uganda. Google tekakasa batunzi ba Kumpi Market Uganda era teewa Kabonero ka Bizinensi Akakakasiddwa.','Bwe kiba kyetaagisa, Kumpi Market Uganda eyinza okusaba empapula z’okwewandiisa kwa bizinensi oba empapula endala ezikwatagana okuzikebera.']},
      {heading:'Akabonero kitegeeza ki',body:['Bizinensi ezimala bulungi enkola y’okukakasa eya Kumpi Market Uganda zokka ze ziyinza okulaga Akabonero ka Bizinensi Akakakasiddwa.','Akabonero kalaga nti akawunti yayita mu kwekebejjebwa. Tekakakasa mutindo gwa kintu, kutuusa, bukuumi bw’okusasula oba nkomerero ya nkolagana. Abaguzi nabo balina okwekebejja.']}
    ]},
    'delivery-and-collection': {title:'Okutuusa n’okwefunira ebintu',summary:'Ani ategeka okutuusa, okwefunira, ssente n’obudde.',sections:[
      {heading:'Enteekateeka zikolebwa butereevu',body:['Kumpi Market Uganda kati teddukanya, tewa riders mirimu era tekakasa mpeereza za courier oba abatwala ebintu.','Omuguzi n’omutunzi balina okukkanya ku kwefunira oba okutuusa ekintu, enkola, ssente, obudde n’obuvunaanyizibwa bwa buli omu.']},
      {heading:'Nga tonnakwasa ssente oba bintu',body:['Kakasa ebikwata ku kutuusa oba okwefunira n’omuntu omulala. Bw’oba ogenda kwefunira, londawo ekifo ekisaamusaamu era kebera ekintu nga tonnasasula bwe kiba kisoboka.','Toteebereza nti Kumpi Market Uganda ewa empeereza y’okutuusa ebintu okuggyako ng’omukutu gulangirira empeereza eyo mu bulambulukufu mu biseera eby’omu maaso.']}
    ]},
    'safety-scams-and-reporting': {title:'Obukuumi, obulimba n’okuloopa',summary:'Tegeera obubonero bw’akabi era oloope ebirango oba akawunti eziteeberezebwa.',sections:[
      {heading:'Obubonero bw’akabi',body:['Beera mwegendereza nga bakusaba okusasula nga bukyali mu kukukaka, ebikwata ku mutunzi tebikwatagana, ebifaananyi bikoppe, emiwendo tegirina makulu, link ziteeberezebwa oba bakusaba ebyama.','Totuma muntu mulala password, PIN ya waleti, OTP oba koodi y’okukakasa.']},
      {heading:'Loopa ku mukutu',body:['Kozesa ekifo eky’okuloopa ku kirango oba akawunti ekwatibwako. Waayo amawulire amatuufu era amanyiddwa agayamba Kumpi Market Uganda okutegeera ekizibu.','Toteeka mpapula zo ez’ekyama, ebikwata ku kusasula oba amawulire ag’ekyama ag’omuntu omulala mu ndowooza ez’olukale.']},
      {heading:'Okukebera n’okukola',body:['Kumpi Market Uganda yeekebejja alipoota era eyinza okukola okusinziira ku Mateeka g’Ekitundu. Obudde bw’okukebera buyinza okukyuka; tewali budde butongole obusuubizibwa.']}
    ]},
    'community-guidelines': {title:'Amateeka g’Ekitundu',summary:'Emitindo egikozesebwa ku birango n’emirimu gy’akataale.',sections:[
      {heading:'Goberera amateeka agalangiddwa',body:['Abakozesa bonna balina okugoberera Amateeka g’Ekitundu n’Amateeka n’Obukwakkulizo bwa Kumpi Market Uganda. Ebirango birina okuba eby’amateeka, ebituufu, ebikwatagana era eby’ekitiibwa.','Toteeka bintu bikugiddwa, bikolwa bya bulimba, bigambo ebikyusa amazima, okuvuma, spam oba ebimenya eddembe ly’abalala.']},
      {heading:'Soma amateeka gonna',body:['Omuko ogw’enjawulo ogw’Amateeka g’Ekitundu gulimu amateeka amajjuvu n’ebintu ebitakkirizibwa. Bisome nga tonnateeka kirango oba bw’oba obuusabuusa.']}
    ]},
    'listing-removals-suspensions-and-appeals': {title:'Okuggyawo ebirango, okuyimiriza akawunti n’okusaba okwetegerezebwa',summary:'Ekibaawo ekirango oba akawunti bwe bikugibwa n’engeri y’okusaba okuddamu okukebera.',sections:[
      {heading:'Kumpi Market Uganda bw’ekola ekikolwa',body:['Kumpi Market Uganda eyinza okuggyawo ekirango oba okukugira akawunti bwe kizuula okumenya amateeka oba akabi k’obukuumi. Okugula pulogula tekulemesa kirango ekimenya amateeka kuggyibwawo.','Kumpi Market Uganda etegeeza abantu abakoseddwa era n’ennyonnyola ensonga lwaki ekirango kiggyiddwawo oba akawunti eyimiriziddwa.']},
      {heading:'Waayo okusaba okuddamu okukebera',body:['Akawunti yo bwe eyimirizibwa, kozesa ekifo eky’okusaba okuddamu okukebera mu akawunti. Nnyonnyola lwaki olowooza nti ekikolwa kyali kikyamu era oteekemu amawulire agakwata ku nsonga.','Ku kirango ekiggyiddwawo, osobola okusaba okukebera ng’oyita mu buyambi. Toteeka password, PIN ya waleti, OTP oba koodi z’okukakasa mu kusaba kwo.']}
    ]},
    'ambassador-programme': {title:'Pulogula y’Ababaka',summary:'Engeri y’okuyita abantu butereevu n’engeri empeera y’ababaka gy’ekolamu.',sections:[
      {heading:'Okuyita abantu butereevu',body:['Pulogula y’Ababaka eya Kumpi Market Uganda ewa empeera ku bikolwa ebikkirizibwa okuva mu bantu be wayita butereevu, okusinziira ku mateeka ga pulogula n’obusente obuteekeddwawo.','Pulogula ya ddaala limu: omubaka ayinza okufunira ku kugula pulogula okukkirizibwa okukolebwa abantu be yayita butereevu. Tekigenda ku bantu abo be bayita.']},
      {heading:'Waleti n’okuggya ssente',body:['Empeera ezikkirizibwa zirabikira mu waleti y’omubaka. Okusaba okuggya ssente kugoberera amateeka, okukebera n’enkola za pulogula eziriwo kati.','Kebera amawulire agali ku dashboard. Toteebereza nti ssente zijja kufulumizibwa mangu oba nga tezinnakolebwa.']}
    ]},
    'privacy-and-account-requests': {title:'Ebyama n’okusaba ku akawunti',summary:'Engeri y’okutuukirira Kumpi Market Uganda ku mawulire go ag’obuntu n’okusazaamu akawunti.',sections:[
      {heading:'Kozesa ebikozesebwa mu akawunti ebiriwo',body:['Kozesa enkola y’ebyama oba akawunti eri ku mukutu okuwaayo okusaba. Osobola n’okutuukirira obuyambi obutongole ku nsonga ya akawunti oba data.','Kumpi Market Uganda teewa budde obutakakasiddwa obw’okumaliriza okusazaamu oba okusaba kwa data endala. Enkola esinziira ku kika ky’okusaba n’ebiragiro ebigobererwa.']},
      {heading:'Kuuma ebyama byo',body:['Totuma password, PIN ya waleti, OTP oba koodi z’okukakasa eri obuyambi. Waayo amawulire ageetaagisa okutegeera okusaba kwo kwokka.']}
    ]},
    'contact-support': {title:'Tuukirira obuyambi bwa Kumpi Market Uganda',summary:'Engeri entongole ez’okufuna obuyambi n’obudde bw’okuddamu obusuubirwa.',sections:[
      {heading:'Amawulire g’okutuukirira obuyambi',body:['Email: support@kumpimarketuganda.com','Essimu ne WhatsApp: +256 794364548','Zino ze ngeri entongole ez’okutuukirira obuyambi ezirangiddwa Kumpi Market Uganda. Kozesa zo ku buyambi bwa akawunti, kirango, kusasula oba ekizibu ku mukutu.']},
      {heading:'Obudde bw’okuddamu',body:['Okuddamu kuyinza okutwala essaawa 24 oba okusingawo, oluusi ennaku z’emirimu nga 3–4. Kino kuteebereza, si kisuubizo ky’okuddamu oba okugonjoola ekizibu.','Ku birango oba akawunti eziteeberezebwa, kozesa n’ekifo eky’okuloopa ku mukutu.']},
      {heading:'Kuuma akawunti yo',body:['Abakozi b’obuyambi tebeetaaga password yo, PIN ya waleti, OTP oba koodi y’okukakasa. Totugabana na muntu yenna.']}
    ]}
  }
};

export const faqTranslations: Record<Exclude<InformationLanguage, 'en'>, [string, string][]> = {
  sw: [
    ['Je, Kumpi Market Uganda huuza bidhaa zilizoorodheshwa?','Hapana. Kumpi Market Uganda hutoa soko la kuwaunganisha watangazaji na wanunuzi. Wanunuzi na wauzaji hukubaliana moja kwa moja.'],
    ['Je, Kumpi Market Uganda hutoa waendesha usafirishaji?','Kwa sasa hapana. Wanunuzi na wauzaji hupanga moja kwa moja uwasilishaji au kuchukua bidhaa, njia, gharama na muda.'],
    ['Ninaweza kutumia njia gani kulipia vifurushi?','Jukwaa linaunga mkono MTN Mobile Money na Airtel Money kwa malipo husika ya vifurushi. Fuata maelekezo ya sasa kwenye jukwaa.'],
    ['Je, Beji ya Biashara Iliyothibitishwa inahakikisha biashara?','Hapana. Inaonyesha kuwa biashara imefaulu ukaguzi wa Kumpi Market Uganda. Si dhamana ya ubora, uwasilishaji au matokeo ya biashara.'],
    ['Ninaripotije tangazo linalotia shaka?','Tumia kipengele cha kuripoti kwenye tangazo au akaunti husika.'],
    ['Ninawezaje kukata rufaa dhidi ya kusimamishwa kwa akaunti?','Tumia kipengele cha rufaa ndani ya akaunti na ueleze kwa nini unaamini uamuzi haukuwa sahihi.'],
    ['Ninawezaje kuwasiliana na msaada?','Tuma barua pepe support@kumpimarketuganda.com au piga/WhatsApp +256 794364548. Jibu linaweza kuchukua saa 24 au zaidi, wakati mwingine siku 3–4 za kazi.']
  ],
  lg: [
    ['Kumpi Market Uganda etunda ebintu ebiteereddwa ku mukutu?','Nedda. Kumpi Market Uganda egatta abatunzi n’abaguzi. Abaguzi n’abatunzi be bakkaanya ku busuubuzi butereevu.'],
    ['Kumpi Market Uganda ewa abantu abatwala ebintu?','Si kati. Abaguzi n’abatunzi be bategeka okutuusa oba okwefunira ebintu, enkola, ssente n’obudde.'],
    ['Nkozesa ngeri ki okusasula pulogula?','Omukutu gukozesa MTN Mobile Money ne Airtel Money ku kusasula pulogula ezikwatibwako. Goberera ebiragiro ebiriwo ku mukutu.'],
    ['Akabonero ka Bizinensi Akakakasiddwa kakakasa obusuubuzi?','Nedda. Kalaga nti bizinensi yayita mu kwekebejjebwa kwa Kumpi Market Uganda. Tekakakasa mutindo, kutuusa oba nkomerero y’obusuubuzi.'],
    ['Nloopa ntya ekirango ekiteeberezebwa?','Kozesa ekifo eky’okuloopa ku kirango oba akawunti ekwatibwako.'],
    ['Nnyinza ntya okusaba okuddamu okukebera akawunti eyimiriziddwa?','Kozesa ekifo eky’okusaba okuddamu okukebera mu akawunti era onnyonnyole lwaki olowooza nti ekikolwa kyali kikyamu.'],
    ['Ntuukirira ntya obuyambi?','Weereza email ku support@kumpimarketuganda.com oba kuba/kozesa WhatsApp +256 794364548. Okuddamu kuyinza okutwala essaawa 24 oba okusingawo, oluusi ennaku z’emirimu 3–4.']
  ]
};
