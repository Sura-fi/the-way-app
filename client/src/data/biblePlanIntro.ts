// The introduction to the yearly Bible reading plan, from the client's PDF
// (docs/reference/bible-plan-2019.pdf, pages 1-3).
//
// Amharic: verbatim from the PDF, except a stray space in "? ›" and two typos
// the client approved fixing (በመጸሐፍ → በመጽሐፍ, ክርሰቲያን → ክርስቲያን), and "ነፍስ ልጆች"
// in the title, the client's wording for the whole app since 2026-12-29.
// English: a DRAFT translation, waiting for the client's approval.
// Generated once from the PDF; edit by hand from now on.

export interface Bilingual {
  am: string;
  en: string;
}

export type IntroBlock =
  { kind: "p"; text: Bilingual } | { kind: "point"; marker: Bilingual; lead?: Bilingual; text: Bilingual };

export interface IntroSection {
  title: Bilingual;
  blocks: IntroBlock[];
}

/** false until the client approves the English translation */
export const INTRO_ENGLISH_APPROVED = false;

export const BIBLE_PLAN_INTRO = {
  blessing: {
    am: "በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ አሜን",
    en: "In the name of the Father, the Son and the Holy Spirit, one God. Amen.",
  },
  title: {
    am: "የቀሲስ ደጀኔ ኮርሳ የነፍስ ልጆች የመጽሐፍ ቅዱስ ማንበቢያ ዓመታዊ መርሐግብር",
    en: "The yearly Bible reading plan for the confession children of Kesis Dejene Korsa",
  },
  subtitle: { am: "ኦርቶዶክሳዊ የመጽሐፍ ቅዱስ ንባብ መንገድ", en: "The Orthodox way of reading the Bible" },
  sections: [
    {
      title: { am: "በመታዘዝ ማንበብ", en: "Reading in obedience" },
      blocks: [
        {
          kind: "p",
          text: {
            am: "መጽሐፍ ቅዱስ በእግዚአብሔር መንፈስ አነሣሽነት፣ መሪነትና ገላጭነት የተጻፈ፣ ከሰማያት ወደ ሰው የተላከ መልእክት ነው፡፡ በዚህም መሠረት ለማንበብ የሚቀርብ ሁሉ በመታዘዝ መንፈስ ሊቀርብ ይገባዋል፡፡ ከዘፍጥረት እስከ ራእየ ዮሐንስ ድረስ አንድ ዓይነትን መልእክት - ያም እግዚአብሔር ለዓለም ድኅነት ያለውን አሳብ - የሚያስተላልፍ መጽሐፍ ነው፡፡",
            en: "The Bible is a message sent from heaven to humankind, written by the inspiration, guidance and revelation of the Spirit of God. So everyone who comes to read it should come in a spirit of obedience. From Genesis to the Revelation of John it is one book carrying one message: God's purpose for the salvation of the world.",
          },
        },
        {
          kind: "p",
          text: {
            am: "የእግዚአብሔርን አሳብ የማስተላለፉን ያህል በሰው ቋንቋ ልክ የተነገረም ነው፡፡ ይህ ማለት የመጽሐፉ ክፍል በተጻፈበት ዘመን የነበረውን ሁኔታ የሚያንጸባርቅ፣ መንፈስ ቅዱስ የጻፊውን ማንነትና ነጻነት ሳይነጥቀው እንዲያውም እያገዘው የተጻፈ ማለት ነው፡፡ ኦርቶዶክሳዊት ቤተ ክርስቲያን ለሁለቱም (ለአምላካዊው አሳብ እና ለጸሐፊው ማንነት) ቦታ ትሰጣለች፡፡",
            en: "Just as it carries God's purpose, it is also spoken in the measure of human language. This means each part of the book reflects the circumstances of the time it was written in: the Holy Spirit did not take away the writer's identity and freedom, but helped him as he wrote. The Orthodox Church gives a place to both, the divine purpose and the identity of the writer.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ወደ መጽሐፍ ቅዱስ የሚቀርብ ሰው ‹ምን ዓይነት መረጃ አገኛለሁ?› ብሎ ሳይሆን ‹እንዴት ልድን እችላለሁ?› እያለ ሊቀርብ ይገባዋል፡፡ ከመረጃው ይልቅ ድኅነቱ ሊያሳስበው ይገባል፡፡ የሚከተሉት ሁለት ነገሮች አስፈላጊዎች ናቸው፡-",
            en: "Whoever comes to the Bible should come asking not ‹What information will I get?› but ‹How can I be saved?›. Their salvation should concern them more than information. Two things are essential:",
          },
        },
        {
          kind: "point",
          marker: { am: "ሀ.", en: "a." },
          lead: {
            am: "ሁልጊዜም በመደነቅና አዲስ ነገርን በመፈለግ ማንበብ",
            en: "Read always with wonder, seeking something new",
          },
          text: {
            am: "አንዱን ክፍል ብቻ እንኳን ደጋግመን ብናነብብ ጥንቃቄያችንን እንደጠበቅን፣ ጉጉታችን ከፍ እንዳለ፣ አዲስ እይታን ይዘን፣ ለመለወጥ ተዘጋጅተን መሆን ይገባል፡፡",
            en: "Even when we read the same passage again and again, we should come to it watchful, eager, with fresh eyes and ready to be changed.",
          },
        },
        {
          kind: "point",
          marker: { am: "ለ.", en: "b." },
          lead: { am: "ለመስማት በመዘጋጀት ማንበብ", en: "Read ready to listen" },
          text: {
            am: "መጽሐፍ ቅዱስን እናነብበዋለን፤ ግን ያነበብነውን ቃሉን አንሰማውም፡፡ መስማታችን የሚታወቀው የሰማነውን ቃል በመፈጸማችን ነው፡፡ ይህም መታዘዝ ተብሎ ይጠራል፡፡ ያነበብነውን የምናነብበው ለእኛ እስከሆነ ድረስ የሚቀድመው ነገር ለቃሉ መታዘዝ ነው፡፡ በተቃራኒው ግን እኛ ያነበብነውን ለሰዎች ለመንገር ስንፈጥን ከመታዘዝ ውጪ እንሆናለን፡፡ መናገር እናቁም መስማትን እናስቀድም! ‹ጌታ ሆይ እንደ ቃልህ ይደረግልኝ› ማለትን እንጀምር፡፡",
            en: "We read the Bible, yet we do not hear the word we have read. Our hearing shows in our doing of the word we heard; this is called obedience. As long as we read for ourselves, what comes first is obedience to the word. But when we hurry to tell others what we have read, we step outside obedience. Let us stop speaking and put listening first! Let us begin to say, ‹Lord, let it be done to me according to your word.›",
          },
        },
      ],
    },
    {
      title: { am: "ከቤተ ክርስቲያን ጋር ሆኖ ማንበብ", en: "Reading with the Church" },
      blocks: [
        {
          kind: "p",
          text: {
            am: "መጻሕፍትን ያወቅናቸው፣ የተቀበልናቸው እና የምንተረጉማቸው ከቤተ ክርስቲያን እና በቤተ ክርስቲያን ውስጥ (ጋር) ሆነን ነው፡፡ ወደ መጽሐፍ ቅዱስ የምንቀርበው በመታዘዝ ብቻ ሳይሆን በቤተ ክርስቲያናዊም መንገድ በመጓዝ ነው፡፡ ለእያንዳንዳችን በቀጥታ የመጻፉን ያህል በኅብረት ላለን ተሳትፎም ተጽፎአል፡፡ መጽሐፍንና ቤተ ክርስቲያንን መነጣጠል አንችልም፡፡ ይህም በሁለት መንገድ ይገለጻል፡-",
            en: "We came to know the Scriptures, received them and interpret them from the Church and within (together with) the Church. We come to the Bible not only in obedience but also by walking in the way of the Church. As much as it was written to each of us directly, it was also written for our life together in communion. We cannot separate the Book from the Church. This shows in two ways:",
          },
        },
        {
          kind: "point",
          marker: { am: "ሀ.", en: "a." },
          lead: {
            am: "መጽሐፍ ቅዱስን ያገኘነው በቤተ ክርስቲያን በኩል በእርስዋ ውስጥ ሆነን ነው",
            en: "We received the Bible through the Church, from within her",
          },
          text: {
            am: "ከመጻሕፍቱ እርስዋ ትቀድማለችና የትኞቹ መጻሕፍት ትክክለኞች እንደሆኑ የነገረችንና ቆጥራ ሰፍራ ያስረከበችን እርስዋ ናት፡፡",
            en: "She comes before the Scriptures: it is she who told us which books are true, and who counted them out and handed them over to us.",
          },
        },
        {
          kind: "point",
          marker: { am: "ለ.", en: "b." },
          lead: {
            am: "መጽሐፍ ቅዱስን የምንተረጉመው በቤተ ክርስቲያን በኩል በእርስዋ ውስጥ ሆነን ነው",
            en: "We interpret the Bible through the Church, from within her",
          },
          text: {
            am: "መጻሕፍቱን የሰጠችን እርስዋ ከሆነች መጻሕፍቱን እንዴት እንደምንረዳቸውም ልትነግረን የምትችለው፣ ትርጉሙንም የምትነግረን እርስዋ ናት፡፡ ለምሳሌ፡- ‹የምታነብበውን ታስተውለዋለህን?› ለሚለው ጥያቄ ኢትዮጵያዊው ጃንደረባ የተናገረው ቃል ይህን የሚያስረዳ ነው - ‹የሚመራኝ ሳይኖር ይህ እንዴት ይቻለኛል?› አለ፤ የቤተ ክርስቲያን አምላክ ቅዱስ ፊልጶስን ልኮ የመጽሐፉን ትርጉም አብራራለት፡፡ የሐዋ፡-8",
            en: "If she is the one who gave us the books, she is also the one who can tell us how to understand them and what they mean. For example, the Ethiopian eunuch's answer to the question ‹Do you understand what you are reading?› shows this: he said, ‹How can I, unless someone guides me?›; and the God of the Church sent Saint Philip to explain the meaning of the book to him. (Acts 8)",
          },
        },
        {
          kind: "p",
          text: {
            am: "መጽሐፍን የሚያነብብ ሰው ከክርስቶስ ጋር በግሉ ይነጋገራል፤ በዚህ ጊዜ የሚመራው ያስፈልገዋል፤ መሪዋ ደግሞ ቤተ ክርስቲያን ናት፡፡ እግዚአብሔር በሰጠው አእምሮው የተረዳውን፣ አባቶች ከሰጡት ማብራሪያና የዘመኑ ምርምር ከደረሰበት እውቀት የተነሣ የሚደርስበትን ግንዛቤ ሁሉ ስለ ትክክለኛነቱ ወደ ቤተ ክርስቲያን ወስዶ በእርስዋ እንዲመዘን ማድረግ አለበት፡፡",
            en: "Whoever reads the Book speaks personally with Christ, and in this he needs a guide; that guide is the Church. All the understanding he reaches, whether from the mind God gave him, from the explanations of the Fathers, or from the knowledge of today's research, he must bring to the Church so that she can weigh whether it is right.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ኦርቶዶክሳውያን በየትኛውም ዘመን ከነበሩና በየትኛውም ቦታ ካሉ የቤተ ክርስቲያን አባላት ክርስቲያኖች ጋር ‹እኛ› እያሉ የሚያመልኩ እንጂ ‹እኔ› እያሉ የሚናገሩ አይደሉም፡፡ መጽሐፍ ቅዱስ የቤተ ክርስቲያን መጽሐፍ ስለሆነ ንባባችንም ይህን ከግምት ያስገባ መሆን አለበት፡፡ ይህን የበለጠ ለመረዳት ቤተ ክርስቲያን በሥርዓተ አምልኮዋ ውስጥ መጻሕፍትን እንዴት እንደምትጠቀምባቸው መመልከት እና የቤተ ክርስቲያን አባቶች መጻሕፍቱን የተረጎሙበትን መንገድ መመርመር በቂ ነው፡፡",
            en: "The Orthodox worship saying ‹we›, together with the members of the Church of every age and every place; they do not speak as ‹I›. Because the Bible is the Church's book, our reading must take this into account. To understand this better, it is enough to look at how the Church uses the Scriptures in her worship and to study how the Fathers of the Church interpreted them.",
          },
        },
      ],
    },
    {
      title: { am: "ክርስቶስን ማዕከል አድርጎ ማንበብ", en: "Reading with Christ at the centre" },
      blocks: [
        {
          kind: "p",
          text: {
            am: "በመጽሐፍ ቅዱስ ውስጥ የሚገኘው አንዱ መጽሐፍ ሌላውን ሙሉ የሚያደርግ፣ ራሱ ሙሉ ለመሆን ደግሞ ሌላውን የሚፈልግ፣ ሁሉም ደግሞ በመተባበር ቆመው አንድን ሙሉ አሳብ የሚያስተላልፉ፣ አንድን መጽሐፍ የፈጠሩ ናቸው፡፡ እንዲህ እንዲሆን ያደረገው፣ ከመጀመሪያው ዐረፍተ ነገር እስከ መጨረሻው ድረስ ያሉት ሁሉ የሚናገሩለት፣ ሁሉን ያስማማ፣ ሁሉን ያስተሳሰረው ገመድ፣ በመጽሐፉ ውስጥ በየገጹ የምናገኘው ክርስቶስ ነው፡፡",
            en: "The books found in the Bible each complete one another, and each needs the others to be complete; standing together they carry one whole message and form one book. What makes it so is Christ, whom we find on every page: the One all of them speak of from the first sentence to the last, who brings everything into harmony, the cord that binds everything together.",
          },
        },
        {
          kind: "p",
          text: {
            am: "እያንዳንዱን የመጽሐፍ ቅዱስ ክፍል ነጣጥሎ ማጥናት አስፈላጊ ቢሆንም ከሌሎቹ ክፍሎች ጋር ያለውን አንድነት መርሳት ግን ውጤቱን አደገኛ ያደርገዋል፡፡ ተለያይተው ከተጻፉት የታሪክ መነሻዎች ሁሉን እስከጠቀለለው ፍጻሜ ድረስ ገጣጥሞ ማጥናት ኦርቶዶክሳዊ መንገድ ነው፡፡ በዚህ ሂደት ውስጥ የአንድነቱ ማሰሪያ የሆነውን ክርስቶስን እየተመለከቱ የክፍሎቹን አንድነት ጠብቆ መጽሐፍ ቅዱስን ማንበብ ይገባል፡፡",
            en: "Although studying each part of the Bible on its own is necessary, forgetting its unity with the other parts makes the result dangerous. Studying it as a whole, from the separate beginnings of its history to the end that gathers everything up, is the Orthodox way. In this, we should read the Bible keeping its parts together, looking to Christ, the bond of that unity.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ክርስቶስን ማዕከል አድርጎ ማንበብ ከላይ የተመለከትነው ከቤተ ክርስቲያን ጋር ሆኖ መጽሐፍ ቅዱስን የማንበብ ውጤት ነው፡፡ ብሉይ ኪዳንን ስናነብብ ወደ ክርስቶስ የሚጠቁሙ ብዙ ምልክቶችንና ወደ እርሱ የሚያደርሱ መንገዶችን እናገኛለን፡፡ በብሉይ ላይ ተመሥርተን ሐዲስ ኪዳንን ስንመለከት፣ በሐዲስ ላይ ቆመን ብሉይን ስናጠና ሁሉም መጻሕፍት የትኩረታቸውን ማዕከል ወደ ክርስቶስ ሲያደርጉ እናገኛቸዋለን፡፡",
            en: "Reading with Christ at the centre is the fruit of reading the Bible with the Church, as we saw above. When we read the Old Testament, we find many signs that point to Christ and paths that lead to Him. When we look at the New Testament grounded in the Old, and study the Old standing on the New, we find all the books making Christ the centre of their focus.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ኦርቶዶክሳዊት ቤተ ክርስቲያን መጽሐፍ ቅዱስን ከምትተረጉምባቸው መንገዶች አንዱ ምሳሌያዊ አካሄድ ነው፡፡ በዚያም መሠረት በብሉይ ኪዳን ውስጥ ክርስቶስን የምናገኝባቸው ብዙ ምልክቶችንና ምሳሌዎችን እናገኛለን፡፡ ለምሳሌ፡- በስንዴና በወይን መሥዋዕትን ለእግዚአብሔር ያቀርብ የነበረው ካህኑና ንጉሡ መልከጼዴቅ፣ ውኃን በምድረ በዳ ለእስራኤል ያፈልቅ የነበረው ዐለት፣ በግፍ ወደ ግብፅ የተሸጠው ዮሴፍ፣ ሌሎችም ሁሉ የክርስቶስ ምሳሌዎች ነበሩ፡፡",
            en: "One of the ways the Orthodox Church interprets the Bible is the symbolic (typological) approach. On that basis we find in the Old Testament many signs and figures in which we meet Christ. For example, Melchizedek, the priest and king who offered sacrifice to God in wheat and wine; the rock that poured out water for Israel in the wilderness; Joseph, unjustly sold into Egypt; and many others were all figures of Christ.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ስለዚህም የትኛውንም የመጽሐፍ ቅዱስ ክፍል የሚያነብብ ንባቡን ከሌሎች ክፍሎች ጋር በማስተሳሰር በውጤቱም ክርስቶስን ማዕከል በማድረግ ሊያነብብ ይገባል፡፡ ክርስቲያን ማለት ወደ የትኛውም ቦታ ቢመለከት ክርስቶስን ማየት የሚችልና በዚያም ምክንያት በእርሱ የሚደሰት ነው፡፡",
            en: "So whoever reads any part of the Bible should read it connected with the other parts, and so with Christ at the centre. A Christian is one who can see Christ wherever he looks, and who rejoices in Him because of it.",
          },
        },
      ],
    },
    {
      title: { am: "‹ለእኔ ነው› ብሎ ማንበብ", en: "Reading as ‹It is for me›" },
      blocks: [
        {
          kind: "p",
          text: {
            am: "ቅዱስ አባ ማርቆስ ቅዱሳት መጻሕፍትን ስለማንበብ እንዲህ ብሎ ነበር፡- ‹በመንፈሱ ትሑት የሆነና ራሱን በመንፈሳዊ ተግባራት የጠመደ ሰው ቅዱሳት መጻሕፍትን በሚያነብብት ጊዜ የሚያነብበውን ሁሉ ለራሱ ብሎ እንጂ ባልንጀራውን አስቦ (ለባልንጀራው አድርጎ) አያነብብም›",
            en: "Saint Abba Mark said this about reading the Holy Scriptures: ‹One who is humble in spirit and devoted to spiritual work, when he reads the Holy Scriptures, reads everything for himself, not thinking of his neighbour (applying it to his neighbour).›",
          },
        },
        {
          kind: "p",
          text: {
            am: "በዚህም መሠረት የምናነብበውን ሁሉ በራሳችን ሕይወት ለመተግበር ስንል ማንበብ ይኖርብናል፡፡ ጥያቄያችን ‹ይህ ምን ማለት ነው?› የሚል ብቻ ሳይሆን ‹ይህ ለእኔ (ከእኔ ሕይወት አንጻር) ምን ማለት ነው?› የሚል መሆን ይገባዋል፡፡ ንባባችን ከክርስቶስ ጋር የምንነጋገርበት መንገድ ስለሆነ እርሱ በምናነብበው ቃል ውስጥ እኛን ሲያናግረን፣ እኛ ደግሞ በልባችን ለእርሱ መልስ እንሰጣለን፡፡",
            en: "So we should read in order to live out in our own lives everything we read. Our question should not only be ‹What does this mean?› but ‹What does this mean for me (for my life)?›. Because our reading is a way of speaking with Christ, as He speaks to us in the word we read, we answer Him in our hearts.",
          },
        },
        {
          kind: "p",
          text: {
            am: "በመጻሕፍት ተጽፈው የምናገኛቸውን ታሪኮች በሙሉ የእኛ እንደሆኑ እያሰብን ማንበብ ስንጀምር ብዙ ጥቅም እናገኝበታለን፡፡ ለምሳሌ፡- የአዳምን ውድቀት የራሳችን አድርገን ስንመለከተው፣ እግዚአብሔር ለአዳም ያቀረበውን ጥያቄ ደግሞ ለእኛ የቀረበ አድርገን እንወስደውና - ‹አዳም ሆይ ወደ የት አለህ?› እያልን ራሳችን መመርመር እንጀምራለን፡፡ ‹ወንድምህ አቤል ወደ የት አለ?› ያለውን ስናነብብ በውስጣችን የተቀበረው ቃየንነት (ባልንጀራን መጥላት፣ ራስ ወዳድነት፣ ጥላቻ ነግሦበት የሕግ ሁሉ ፍጻሜ ከሆነው ከፍቅር የራቀው ሕይወታችን) ተገልጦ ይታየናል፡፡",
            en: "When we begin to read all the stories written in the Scriptures as our own, we gain much. For example, when we see Adam's fall as our own, we take God's question to Adam as asked of us, and begin to examine ourselves: ‹Adam, where are you?›. When we read ‹Where is Abel your brother?›, the Cain buried within us is revealed: hating our neighbour, selfishness, a life ruled by hatred and far from love, which is the fulfilment of the whole law.",
          },
        },
        {
          kind: "p",
          text: {
            am: "የጠፋውን ልጅ ምሳሌ በሉቃስ ወንጌል ውስጥ የሚያነብብ ‹የሰጠኸኝን ሀብትህን ያባካንኩ ታናሹ ልጅህ እኔ ነኝ፤ እነሆ አሁን ታርዤና ተርቤ ከቤትህ ኮብልዬ በሩቅ ሀገር አለሁ› እያለ ሲያለቅስ፣ ጌታችን በማቴዎስ ወንጌል የሰጠውን ምሳሌ ያነበበ ደግሞ ‹በጎቹን እረኛቸው እርሱ ያውቃቸዋል፤ ከፍየሎቹ መካከል ግን አንዱ እኔ ነኝ› ብሎ ራሱን በትሕትና ያዋርዳል፡፡",
            en: "One who reads the parable of the lost son in the Gospel of Luke weeps, saying ‹I am your younger son who wasted the wealth you gave me; here I am now, naked and hungry, run away from your house, in a far country›; and one who reads the parable our Lord gave in the Gospel of Matthew humbles himself, saying ‹The shepherd knows his sheep; but among the goats, I am one.›",
          },
        },
        {
          kind: "p",
          text: {
            am: "ለራስ ብሎ ማንበብ የኦርቶዶክሳዊ መጻሕፍት ንባብ አንዱ መንገድ መሆኑን በዚህ ግልጽ ሆኖልናል፡፡ የሚከተሉትን ሦስት ነጥቦችንም ማስተዋል ይገባል፡-",
            en: "This makes it clear that reading for oneself is one of the ways of Orthodox reading of the Scriptures. We should also understand the following three points:",
          },
        },
        {
          kind: "point",
          marker: { am: "1.", en: "1." },
          text: {
            am: "በመጽሐፍ ቅዱስ ውስጥ የምናገኘው ሁሉ የቅድስና (የተቀደሰ) ታሪክ መሆኑን ማስተዋል",
            en: "To understand that everything we find in the Bible is holy (sacred) history.",
          },
        },
        {
          kind: "point",
          marker: { am: "2.", en: "2." },
          lead: {
            am: "የተቀደሰው ታሪክ በዘፈቀደ (በአጋጣሚ) የሆነ ሳይሆን ቦታና ጊዜ ተመርጦለት፣ ሰዎች ተለይተውለት የተፈጸመ መሆኑን መመልከት",
            en: "To see that this sacred history did not happen at random (by chance), but was fulfilled in places and times chosen for it, with people set apart for it",
          },
          text: {
            am: "‹የእግዚአብሔር ፍቅር ለዓለሙ ሁሉ የተሰጠ ቢሆንም ሁልጊዜም በግለሰብ ደረጃ የሚደርሱበት (ሊቀምሱት የሚችሉት) › መሆኑን ማወቅ ማለት ነው፡፡",
            en: "that is, to know that ‹although God's love is given to the whole world, it is always reached (tasted) person by person›.",
          },
        },
        {
          kind: "point",
          marker: { am: "3.", en: "3." },
          lead: {
            am: "የተነበበውን በቀጥታ ወስዶ በራስ ሕይወት ላይ ተፈጸሚ ማድረግ",
            en: "To take what is read and apply it directly to one's own life",
          },
          text: {
            am: "ለውስጣችን ‹እነዚህ በሩቅ ያሉ ቦታዎች ወይም በጥንት ጊዜ የተፈጸሙ ሁነቶች ብቻ አይደሉም፤ ከጌታዬ ጋር ባለኝ ግንኙነት በውስጤ ቀርበው ያሉ፣ እኔንም የሚያካትቱ ታሪኮች ናቸው› ብሎ መንገር ማለት ነው፡፡ ለምሳሌ፡- ስለ ቅዱስ ጴጥሮስ ‹መክዳት› ወይም ስለ ጌታ ‹መከዳት› ስናነብብ በእኛ ሕይወት ውስጥ ‹መክዳት›ም ‹መከዳት›ም የገጠመንን ጊዜ እናስታውሳለን፡፡ ከዚያም ተነሥተን ስለ መክዳታችን እንደ ጴጥሮስ በንስሐ ይቅርታ ጠይቀን እንመለሳለን፤ ስለ ‹መከዳታችን› ደግሞ እንደ ጌታ በይቅርታ ፍቅርን መልሰን እንመሠርታለን፡፡",
            en: "that is, to tell our inner self: ‹These are not only places far away or events of long ago; they are stories near within me in my relationship with my Lord, and they include me too.› For example, when we read of Saint Peter's ‹betraying› or the Lord's ‹being betrayed›, we remember the times in our own lives when we have both ‹betrayed› and ‹been betrayed›. Then, rising from there, we return like Peter, asking forgiveness in repentance for our betraying; and for our ‹being betrayed›, we rebuild love through forgiveness, like the Lord.",
          },
        },
        {
          kind: "p",
          text: {
            am: "ስለሆነም መጽሐፍ ቅዱስን ስናነብብ ራሳችንን ከምናነብበው ነገር ገንጥለንና አርቀን፣ መረጃን ለማግኘት ብቻ የምናነብብ መሆን አይገባንም፤ ይልቁንም በእምነትና በፍቅር ሆነን ልናነብበው ያስፈልገናል፡፡ ይህን አድርገን ስንገኝ የቃሉን ኃይልና ፈዋሽነቱ ላይ እንደርስበታለን፡፡ ከላይ በተጠቀሱት መንገዶች መጽሐፍ ቅዱስን እናነብበው ዘንድ እንነሣ!",
            en: "So when we read the Bible, we must not tear ourselves away from what we read and keep our distance, reading only for information; rather, we need to read it in faith and in love. When we do this, we come to know the power of the word and its healing. Let us rise up to read the Bible in the ways described above!",
          },
        },
      ],
    },
  ] as IntroSection[],
  closing: {
    verse: {
      am: "‹ሕግህ ለእግሬ መብራት፣ ለመንገዴም ብርሃን ነው›",
      en: "‹Your law is a lamp to my feet and a light to my path.›",
    },
    reference: { am: "መዝ፡-118፣105", en: "Psalm 118:105 (119:105 in some Bibles)" },
  },
  editionNote: {
    am: "ማስታወሻ፡- ይህ የንባብ መርሐግብር የተዘጋጀው ቤተ ክርስቲያናችን በ2000 ዓ.ም ባዘጋጀችው የመጽሐፍ ቅዱስ ዕትም ላይ ተመሥርቶ ነው፤ በዚህ መርሐግብር የሚጠቀም ሁሉ ይህን ከግምት ማስገባት ይኖርበታል፡፡",
    en: "Note: This reading plan is based on the edition of the Bible our Church published in 2000 E.C. Everyone using this plan should keep this in mind.",
  },
};
