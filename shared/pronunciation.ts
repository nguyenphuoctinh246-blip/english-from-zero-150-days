// Module phát âm chuyên biệt cho người Việt.
// Ký hiệu IPA theo giọng Anh – Mỹ (General American); ghi chú khác biệt Anh – Anh khi cần.

export interface IpaSound {
  symbol: string;
  type: "short-vowel" | "long-vowel" | "diphthong" | "consonant";
  examples: string[];
  mouthVi: string; // hướng dẫn khẩu hình
  vnNoteVi: string; // lỗi thường gặp của người Việt
  hard: boolean; // âm khó với người Việt
}

const S = (symbol: string, type: IpaSound["type"], examples: string[], mouthVi: string, vnNoteVi: string, hard = false): IpaSound => ({ symbol, type, examples, mouthVi, vnNoteVi, hard });

export const IPA_SOUNDS: IpaSound[] = [
  // Nguyên âm ngắn
  S("ɪ", "short-vowel", ["sit", "ship", "live", "big"], "Miệng mở hẹp, lưỡi hơi thả lỏng, âm NGẮN và dứt khoát – giữa 'i' và 'ê'.", "Hay đọc dài thành /iː/: ship → sheep.", true),
  S("e", "short-vowel", ["bed", "ten", "pen", "desk"], "Miệng mở vừa, khóe môi hơi kéo sang hai bên, giống 'e' tiếng Việt nhưng ngắn.", "Khá dễ; chú ý không kéo dài."),
  S("æ", "short-vowel", ["cat", "bad", "man", "apple"], "Miệng mở RỘNG, hàm dưới hạ xuống, lưỡi thấp – giữa 'a' và 'e'.", "Hay đọc thành 'e' (bad → bed). Hạ hàm nhiều hơn.", true),
  S("ʌ", "short-vowel", ["cup", "bus", "love", "money"], "Miệng mở vừa, thả lỏng, âm ngắn giống 'ă' tiếng Việt.", "Hay đọc thành 'a' dài."),
  S("ɒ", "short-vowel", ["hot", "stop", "job", "clock"], "(Giọng Anh – Anh) Miệng mở tròn, lưỡi hạ thấp, âm ngắn giống 'o' tiếng Việt nhưng ngắn hơn. Giọng Mỹ đọc các từ này bằng /ɑː/.", "Hay đọc thành 'ô'; nhớ giọng Mỹ và Anh khác nhau ở âm này."),
  S("ʊ", "short-vowel", ["book", "good", "put", "foot"], "Môi hơi tròn, thả lỏng, ngắn – giống 'ư' lai 'u' rất ngắn.", "Hay đọc dài thành /uː/: full → fool.", true),
  S("ɑː", "long-vowel", ["hot", "stop", "father", "car"], "Miệng mở rộng, lưỡi thấp và lùi về sau, giống 'a' kéo dài (Mỹ). Anh – Anh: hot là /ɒ/ tròn môi.", "Khá dễ."),
  S("ə", "short-vowel", ["about", "banana", "teacher", "doctor"], "Âm 'ơ' rất nhẹ, ngắn, thả lỏng hoàn toàn – âm phổ biến nhất trong tiếng Anh (schwa).", "Hay đọc rõ từng nguyên âm khiến câu nặng nề. Âm tiết không nhấn thường đọc /ə/.", true),
  // Nguyên âm dài
  S("iː", "long-vowel", ["see", "sheep", "leave", "meet"], "Khóe môi kéo sang hai bên như cười, lưỡi cao, kéo DÀI – 'iii'.", "Phân biệt với /ɪ/: sheep – ship, leave – live.", true),
  S("uː", "long-vowel", ["food", "blue", "school", "two"], "Môi tròn và chu ra, kéo dài 'uuu'.", "Khá dễ; nhớ kéo dài."),
  S("ɜːr", "long-vowel", ["bird", "work", "learn", "first"], "Miệng ở vị trí 'ơ', cong lưỡi lên (Mỹ có âm r).", "Hay đọc thành 'ơ' không có r, hoặc nhầm work /wɜːrk/ với walk /wɔːk/.", true),
  S("ɔː", "long-vowel", ["call", "walk", "talk", "small"], "Môi tròn, miệng mở vừa, kéo dài 'oo'.", "Khá dễ."),
  // Nguyên âm đôi
  S("eɪ", "diphthong", ["day", "name", "make", "rain"], "Trượt từ 'ê' sang 'i': 'ây'.", "Hay đọc thành 'ê' đơn: name → 'nêm'."),
  S("aɪ", "diphthong", ["my", "time", "like", "five"], "Trượt từ 'a' sang 'i': 'ai'.", "Dễ; chú ý âm cuối của từ (like /k/, five /v/)."),
  S("ɔɪ", "diphthong", ["boy", "toy", "choice", "enjoy"], "Trượt từ 'o' sang 'i': 'oi'.", "Dễ."),
  S("aʊ", "diphthong", ["now", "house", "down", "out"], "Trượt từ 'a' sang 'u': 'ao'.", "Dễ."),
  S("oʊ", "diphthong", ["go", "home", "phone", "know"], "Trượt từ 'ô' sang 'u', môi tròn dần: 'âu'. Anh – Anh: /əʊ/.", "Hay đọc thành 'ô' đơn: phone → 'phôn'.", true),
  S("ɪr", "diphthong", ["here", "near", "beer", "year"], "Từ /ɪ/ trượt sang âm r (Anh – Anh: /ɪə/).", "Thường bỏ âm r cuối."),
  S("er", "diphthong", ["hair", "where", "care", "chair"], "Từ /e/ trượt sang âm r (Anh – Anh: /eə/).", "Thường bỏ âm r cuối."),
  S("ʊr", "diphthong", ["tour", "sure", "pure"], "Từ /ʊ/ trượt sang âm r (Anh – Anh: /ʊə/).", "Thường bỏ âm r cuối."),
  // Phụ âm
  S("p", "consonant", ["pen", "people", "stop", "help"], "Mím môi, bật hơi mạnh (đặt tay trước miệng thấy luồng hơi).", "Âm cuối /p/ hay bị nuốt: stop → 'sto'. Phải khép môi ở cuối."),
  S("b", "consonant", ["book", "big", "job", "club"], "Mím môi, bật ra có rung dây thanh.", "Âm cuối /b/ hay bị bỏ: job → 'jo'."),
  S("t", "consonant", ["ten", "time", "cat", "meet"], "Đầu lưỡi chạm lợi trên (sau răng cửa), bật hơi. Khác 't' tiếng Việt.", "Âm cuối /t/ rất hay bị bỏ: cat → 'ca'. Đây là lỗi số 1.", true),
  S("d", "consonant", ["day", "dog", "good", "need"], "Đầu lưỡi chạm lợi trên, có rung. KHÔNG phải 'đ' tiếng Việt.", "Hay bỏ âm cuối /d/: good → 'gu'.", true),
  S("k", "consonant", ["cat", "key", "book", "like"], "Cuống lưỡi chạm ngạc mềm, bật hơi.", "Âm cuối /k/ hay bị nuốt: book → 'búc' yếu."),
  S("ɡ", "consonant", ["go", "good", "bag", "big"], "Như /k/ nhưng có rung.", "Âm cuối /ɡ/ hay bị bỏ: bag → 'be'."),
  S("f", "consonant", ["five", "fish", "coffee", "life"], "Răng trên chạm nhẹ môi dưới, thổi hơi.", "Khá dễ; nhớ đọc âm cuối: life /laɪf/."),
  S("v", "consonant", ["very", "five", "love", "live"], "Như /f/ nhưng có rung dây thanh.", "Âm cuối /v/ hay đọc thành /f/ hoặc bỏ: five → 'phai'.", true),
  S("θ", "consonant", ["think", "three", "thank", "month"], "Đặt đầu lưỡi giữa hai hàm răng, thổi hơi nhẹ, KHÔNG rung.", "Hay đọc thành 't' hoặc 'th' tiếng Việt: think → 'tinh'. Phải thè lưỡi.", true),
  S("ð", "consonant", ["this", "that", "mother", "with"], "Đặt đầu lưỡi giữa hai hàm răng, có rung dây thanh.", "Hay đọc thành 'd' hoặc 'đ': this → 'đít'.", true),
  S("s", "consonant", ["see", "sun", "bus", "class"], "Đầu lưỡi gần lợi trên, môi hơi kéo, thổi hơi tạo tiếng 'xì'.", "Âm cuối /s/ hay bị bỏ: bus → 'bớt', books → 'búc'.", true),
  S("z", "consonant", ["zoo", "zero", "is", "cars"], "Như /s/ nhưng có rung – tiếng 'zzz' như con ong.", "Hay đọc thành /s/: is → 'ít'; hoặc thành 'd'.", true),
  S("ʃ", "consonant", ["she", "shop", "fish", "nation"], "Môi tròn và chu ra, lưỡi lùi về sau, thổi hơi 'suỵt'.", "Hay nhầm với /s/: she → 'xi', sea vs she.", true),
  S("ʒ", "consonant", ["television", "usually", "measure"], "Như /ʃ/ nhưng có rung.", "Ít gặp; hay đọc thành /z/."),
  S("tʃ", "consonant", ["chair", "check", "teacher", "watch"], "Bắt đầu như /t/ rồi bật ra /ʃ/, môi tròn.", "Hay đọc thành 'ch' tiếng Việt (mềm hơn) hoặc bỏ âm cuối: watch → 'wo'.", true),
  S("dʒ", "consonant", ["job", "June", "orange", "page"], "Như /tʃ/ nhưng có rung.", "Hay đọc thành 'gi' hoặc 'z' tiếng Việt: job → 'giốp'.", true),
  S("h", "consonant", ["hello", "house", "how", "who"], "Thổi hơi nhẹ từ cổ họng.", "Dễ."),
  S("m", "consonant", ["man", "mother", "time", "name"], "Mím môi, âm ra mũi.", "Dễ; nhớ khép môi ở cuối từ."),
  S("n", "consonant", ["no", "nine", "ten", "phone"], "Đầu lưỡi chạm lợi trên, âm ra mũi.", "Dễ."),
  S("ŋ", "consonant", ["sing", "long", "morning", "thank"], "Cuống lưỡi chạm ngạc mềm như 'ng' tiếng Việt.", "Đuôi -ing: đọc /ɪŋ/, không thêm /g/ mạnh."),
  S("l", "consonant", ["like", "love", "hello", "feel"], "Đầu lưỡi chạm lợi trên, hơi đi hai bên lưỡi. Âm /l/ cuối (feel) lưỡi vẫn chạm lợi.", "Âm cuối /l/ hay bị bỏ hoặc đọc thành 'u': feel → 'phiu'.", true),
  S("r", "consonant", ["red", "run", "very", "car"], "Cong đầu lưỡi về sau, KHÔNG chạm vào đâu, môi hơi tròn.", "Hay đọc thành 'r' rung hoặc 'z' tiếng Việt; nhầm với /l/: right – light.", true),
  S("w", "consonant", ["we", "water", "work", "one"], "Môi tròn chu ra rồi mở nhanh, như 'qu' nhẹ.", "Hay đọc thành 'qu' hoặc 'v'."),
  S("j", "consonant", ["yes", "you", "year", "yellow"], "Như 'd' miền Nam / 'i' lướt nhanh trước nguyên âm.", "Hay nhầm yet /jet/ với jet /dʒet/."),
];

export interface MinimalPairSet {
  id: string;
  titleVi: string;
  contrast: string;
  tipVi: string;
  pairs: [string, string][];
}

export const MINIMAL_PAIRS: MinimalPairSet[] = [
  { id: "i-ii", titleVi: "Nguyên âm ngắn /ɪ/ và dài /iː/", contrast: "/ɪ/ – /iː/", tipVi: "/iː/ kéo dài, cười rộng; /ɪ/ ngắn, thả lỏng. Đọc nhầm có thể gây hiểu lầm (sheet – shit, beach – bitch).", pairs: [["ship", "sheep"], ["live", "leave"], ["sit", "seat"], ["fill", "feel"], ["hit", "heat"], ["bin", "bean"], ["it", "eat"], ["fit", "feet"]] },
  { id: "s-sh", titleVi: "Phân biệt /s/ và /ʃ/", contrast: "/s/ – /ʃ/", tipVi: "/s/: môi kéo ngang, lưỡi đưa ra trước (xì). /ʃ/: môi chu tròn, lưỡi lùi sau (suỵt).", pairs: [["see", "she"], ["sip", "ship"], ["sell", "shell"], ["sort", "short"], ["save", "shave"], ["seat", "sheet"], ["mass", "mash"], ["sue", "shoe"]] },
  { id: "l-r", titleVi: "Phân biệt /l/ và /r/", contrast: "/l/ – /r/", tipVi: "/l/: đầu lưỡi CHẠM lợi trên. /r/: cong lưỡi về sau, KHÔNG chạm, môi hơi tròn.", pairs: [["light", "right"], ["long", "wrong"], ["lead", "read"], ["low", "row"], ["fly", "fry"], ["glass", "grass"], ["collect", "correct"], ["play", "pray"]] },
  { id: "th", titleVi: "Âm /θ/ và /t/, /ð/ và /d/", contrast: "/θ/ – /t/, /ð/ – /d/", tipVi: "Thè đầu lưỡi giữa hai hàm răng. /θ/ không rung (think), /ð/ có rung (this).", pairs: [["think", "tink"], ["three", "tree"], ["thank", "tank"], ["thin", "tin"], ["they", "day"], ["then", "den"], ["those", "doze"], ["breathe", "breed"]] },
  { id: "ch-j", titleVi: "Âm /tʃ/, /dʒ/ và /ʃ/", contrast: "/tʃ/ – /dʒ/ – /ʃ/", tipVi: "/tʃ/ = t + ʃ (chair), /dʒ/ = d + ʒ có rung (job), /ʃ/ không có tiếng 't' ở đầu (share).", pairs: [["chair", "share"], ["cheap", "jeep"], ["watch", "wash"], ["chin", "gin"], ["choose", "shoes"], ["rich", "ridge"], ["chop", "shop"], ["H", "age"]] },
  { id: "final", titleVi: "Âm cuối (final consonants)", contrast: "có âm cuối – không có âm cuối", tipVi: "Người Việt hay bỏ âm cuối. Luôn hoàn thành âm cuối: khép môi với /p/, /b/, /m/; chạm lợi với /t/, /d/, /n/, /l/; xì hơi với /s/, /z/.", pairs: [["night", "nine"], ["right", "rice"], ["bed", "bet"], ["cab", "cap"], ["bag", "back"], ["hold", "hole"], ["card", "car"], ["wife", "why"]] },
  { id: "ae-e", titleVi: "Âm /æ/ và /e/", contrast: "/æ/ – /e/", tipVi: "/æ/ hạ hàm dưới nhiều, miệng mở rộng; /e/ mở vừa.", pairs: [["bad", "bed"], ["man", "men"], ["sad", "said"], ["pan", "pen"], ["had", "head"], ["sat", "set"], ["bag", "beg"], ["laughed", "left"]] },
  { id: "u-uu", titleVi: "Âm /ʊ/ và /uː/", contrast: "/ʊ/ – /uː/", tipVi: "/uː/ môi chu tròn, kéo dài; /ʊ/ ngắn, thả lỏng.", pairs: [["full", "fool"], ["pull", "pool"], ["look", "Luke"], ["could", "cooed"], ["should", "shoed"], ["foot", "food"]] },
  { id: "v-w", titleVi: "Âm /v/ và /w/", contrast: "/v/ – /w/", tipVi: "/v/: răng trên chạm môi dưới, rung. /w/: môi tròn, không chạm răng.", pairs: [["vest", "west"], ["vine", "wine"], ["vet", "wet"], ["verse", "worse"], ["veil", "whale"]] },
];

export interface RuleLesson {
  id: string;
  titleVi: string;
  explainVi: string;
  groups: { labelVi: string; sound: string; words: string[] }[];
  practice: string[]; // câu luyện tập
}

export const RULES: RuleLesson[] = [
  {
    id: "s-es",
    titleVi: "Phát âm đuôi -s / -es",
    explainVi: "Đuôi -s/-es (số nhiều, ngôi thứ ba, sở hữu 's) có 3 cách đọc, phụ thuộc âm CUỐI của từ gốc (âm, không phải chữ).",
    groups: [
      { labelVi: "Sau âm vô thanh /p/, /t/, /k/, /f/, /θ/ → đọc /s/", sound: "/s/", words: ["stops", "cats", "books", "laughs", "months", "works"] },
      { labelVi: "Sau /s/, /z/, /ʃ/, /tʃ/, /dʒ/, /ʒ/ → đọc /ɪz/ (thêm 1 âm tiết)", sound: "/ɪz/", words: ["buses", "boxes", "washes", "watches", "pages", "oranges"] },
      { labelVi: "Sau các âm còn lại (nguyên âm, âm hữu thanh) → đọc /z/", sound: "/z/", words: ["dogs", "plays", "cars", "lives", "friends", "goes"] },
    ],
    practice: ["She works in two offices.", "My friends like apples and oranges.", "He watches the news and reads books."],
  },
  {
    id: "ed",
    titleVi: "Phát âm đuôi -ed",
    explainVi: "Đuôi -ed (quá khứ, V3) có 3 cách đọc. Lỗi phổ biến: đọc mọi đuôi -ed thành /ɪd/ (worked → 'work-ed').",
    groups: [
      { labelVi: "Sau /t/, /d/ → đọc /ɪd/ (thêm 1 âm tiết)", sound: "/ɪd/", words: ["wanted", "needed", "started", "decided", "visited", "ended"] },
      { labelVi: "Sau âm vô thanh /p/, /k/, /f/, /s/, /ʃ/, /tʃ/, /θ/ → đọc /t/", sound: "/t/", words: ["stopped", "worked", "laughed", "missed", "washed", "watched"] },
      { labelVi: "Sau các âm còn lại → đọc /d/", sound: "/d/", words: ["played", "lived", "called", "cleaned", "opened", "studied"] },
    ],
    practice: ["I worked late and watched TV.", "She wanted to travel, so she saved money.", "We played football and stayed at home."],
  },
  {
    id: "word-stress",
    titleVi: "Trọng âm từ",
    explainVi: "Âm tiết được nhấn đọc to hơn, dài hơn, cao hơn; âm tiết không nhấn thường đọc nhẹ thành /ə/. Sai trọng âm khiến người bản xứ khó hiểu hơn cả sai âm.",
    groups: [
      { labelVi: "Danh từ, tính từ 2 âm tiết: thường nhấn âm 1", sound: "Oo", words: ["TEAcher", "OFfice", "HAPpy", "MONey", "PROblem", "WEEKend"] },
      { labelVi: "Động từ 2 âm tiết: thường nhấn âm 2", sound: "oO", words: ["reLAX", "beGIN", "deCIDE", "exPLAIN", "reTURN", "aGREE"] },
      { labelVi: "Từ tận cùng -tion, -sion, -ic: nhấn âm ngay trước", sound: "..O.", words: ["inforMAtion", "deCIsion", "proDUCtion", "ecoNOMic", "preSENtation", "eLECtric"] },
      { labelVi: "Số đếm: -teen nhấn cuối, -ty nhấn đầu", sound: "oO / Oo", words: ["thirTEEN", "THIRty", "fifTEEN", "FIFty", "eighTEEN", "EIGHty"] },
    ],
    practice: ["Our company has fifteen engineers, not fifty.", "I need more information about the production problem.", "Can you explain the decision?"],
  },
  {
    id: "sentence-stress",
    titleVi: "Trọng âm câu và nhịp điệu",
    explainVi: "Tiếng Anh nhấn vào từ mang nghĩa (danh từ, động từ chính, tính từ, trạng từ, từ phủ định) và đọc lướt từ chức năng (a, the, to, of, and, is, can...). Tiếng Việt đọc đều từng tiếng, nên người Việt cần tập 'lướt'.",
    groups: [
      { labelVi: "Từ được nhấn (content words)", sound: "STRONG", words: ["WANT", "COFfee", "NEVer", "CAN'T", "QUICKly", "MEETing"] },
      { labelVi: "Từ đọc lướt (function words, dạng yếu)", sound: "weak", words: ["to /tə/", "for /fər/", "and /ən/", "can /kən/", "of /əv/", "the /ðə/"] },
    ],
    practice: ["I WANT to GO to the BEACH this WEEKend.", "Can you SEND me the REPORT by FRIday?", "I CAN'T COME to the MEETing toMORrow."],
  },
  {
    id: "linking",
    titleVi: "Nối âm",
    explainVi: "Người bản xứ nối các từ thành một chuỗi. Hiểu nối âm giúp NGHE được tốt hơn rất nhiều.",
    groups: [
      { labelVi: "Phụ âm cuối + nguyên âm đầu → nối liền", sound: "C+V", words: ["turn_off", "get_up", "an_apple", "check_in", "pick_it_up", "look_at"] },
      { labelVi: "Hai phụ âm giống nhau → đọc một lần, giữ lâu hơn", sound: "C+C", words: ["bus_stop", "big_girl", "nice_size", "good_day", "black_coffee"] },
      { labelVi: "/t/ + you → /tʃ/, /d/ + you → /dʒ/", sound: "t+j / d+j", words: ["meet_you", "what_you", "did_you", "would_you", "don't_you"] },
      { labelVi: "Nguyên âm + nguyên âm → chèn /w/ hoặc /j/", sound: "V+V", words: ["go_(w)out", "do_(w)it", "I_(j)am", "she_(j)is", "the_(j)end"] },
    ],
    practice: ["Can I have a cup of tea?", "Did you get up at eight?", "Turn it off and check it out."],
  },
  {
    id: "intonation",
    titleVi: "Ngữ điệu",
    explainVi: "Ngữ điệu thể hiện thái độ và loại câu. Tiếng Việt dùng thanh điệu cho từng chữ; tiếng Anh dùng ngữ điệu cho cả câu.",
    groups: [
      { labelVi: "Câu khẳng định, câu hỏi Wh-: xuống giọng ở cuối ↘", sound: "↘", words: ["I work in an office.↘", "Where do you live?↘", "What time is it?↘"] },
      { labelVi: "Câu hỏi Yes/No: lên giọng ở cuối ↗", sound: "↗", words: ["Are you busy?↗", "Do you like coffee?↗", "Can you help me?↗"] },
      { labelVi: "Liệt kê: lên ở mỗi mục, xuống ở mục cuối", sound: "↗ ↗ ↘", words: ["I need eggs↗, milk↗, and bread.↘"] },
      { labelVi: "Lời mời, đề nghị lịch sự: lên nhẹ, giọng ấm", sound: "↗ (nhẹ)", words: ["Would you like some tea?↗", "Could you open the door?↗"] },
    ],
    practice: ["Are you free tomorrow?↗ Where shall we meet?↘", "We have tea↗, coffee↗, and juice.↘"],
  },
];

export const PRONUNCIATION_LIMITS_VI = [
  "Phần mềm KHÔNG chấm điểm chính xác đến từng âm vị. Công nghệ nhận dạng giọng nói trên trình duyệt (Web Speech API) chỉ chuyển giọng nói thành chữ – nó không đo được bạn phát âm /θ/ hay /t/.",
  "Kết quả 'Máy hiểu là...' chỉ cho biết máy nhận ra những từ nào – đây là thước đo tham khảo về mức độ RÕ RÀNG, không phải điểm phát âm chuẩn.",
  "Cách luyện hiệu quả nhất: nghe mẫu → xem hướng dẫn khẩu hình → nói theo → ghi âm → nghe lại bản ghi và tự so sánh với mẫu.",
  "Nhận dạng giọng nói cần quyền micro, kết nối Internet (trên Chrome/Edge) và chỉ hoạt động trên một số trình duyệt.",
];
