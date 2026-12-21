// Tiếng Anh theo nghề nghiệp – module lựa chọn bổ sung, mở sau khi hoàn thành nền tảng.
import type { Dialogue, SpeakingPrompt, VocabItem } from "./types";
import { parseVocab } from "./curriculum/format";

export interface Scenario {
  id: string;
  titleVi: string;
  title: string;
  dialogue: Dialogue;
  phrases: { en: string; vi: string }[];
  practice: SpeakingPrompt[];
}

export interface Track {
  id: string;
  title: string;
  titleVi: string;
  descVi: string;
  recommendAfterDay: number;
  vocab: VocabItem[];
  scenarios: Scenario[];
}

type RawScenario = { id: string; tv: string; t: string; c: string; l: string[]; ph: string[]; pr: [string, string][] };
const sc = (r: RawScenario): Scenario => ({
  id: r.id,
  titleVi: r.tv,
  title: r.t,
  dialogue: { title: r.t, contextVi: r.c, lines: r.l.map((x) => { const [s, en, vi] = x.split("|"); return { s, en, vi }; }) },
  phrases: r.ph.map((x) => { const [en, vi] = x.split("|"); return { en, vi }; }),
  practice: r.pr.map(([promptVi, sample]) => ({ promptVi, sample })),
});
const track = (id: string, title: string, titleVi: string, descVi: string, after: number, vocab: string[], scenarios: RawScenario[]): Track => ({
  id, title, titleVi, descVi, recommendAfterDay: after,
  vocab: vocab.map((l) => parseVocab(l, 0, titleVi, `occ-${id}`)),
  scenarios: scenarios.map(sc),
});

export const TRACKS: Track[] = [
  track("mdf", "Wood & MDF/HDF factory English", "Tiếng Anh nhà máy sản xuất gỗ và ván MDF/HDF", "Dành cho kỹ sư, giám sát, công nhân kỹ thuật làm việc với chuyên gia và khách hàng nước ngoài trong nhà máy ván sợi.", 60, [
    "wood chips|wʊd tʃɪps|n|dăm gỗ|The wood chips come from the chipper.|Dăm gỗ đến từ máy băm.|chip size|🪵",
    "fiber|ˈfaɪbər|n|sợi gỗ|The fiber quality affects the board.|Chất lượng sợi ảnh hưởng đến tấm ván.|fiber moisture|🧶",
    "refiner|rɪˈfaɪnər|n|máy nghiền sợi|The refiner turns chips into fiber.|Máy nghiền biến dăm thành sợi.|refiner plates|⚙️",
    "dryer|ˈdraɪər|n|máy sấy|The fiber dryer is running at 160 degrees.|Máy sấy sợi đang chạy ở 160 độ.|dryer temperature|🔥",
    "resin|ˈrezɪn|n|keo (nhựa)|We add resin to the fiber.|Chúng tôi trộn keo vào sợi.|resin dosage|🧪",
    "forming station|ˈfɔːrmɪŋ ˈsteɪʃn|n|trạm rải thảm|The forming station makes the mat.|Trạm rải tạo thảm sợi.|mat weight|🧱",
    "hot press|hɑːt pres|n|máy ép nóng|The hot press works continuously.|Máy ép nóng chạy liên tục.|press speed|🗜️",
    "sanding line|ˈsændɪŋ laɪn|n|dây chuyền chà nhám|The sanding line gives a smooth surface.|Dây chuyền chà nhám cho bề mặt mịn.|sanding belt|📏",
    "thickness|ˈθɪknəs|n|độ dày|The thickness tolerance is plus or minus 0.2 mm.|Dung sai độ dày là ±0,2 mm.|thickness gauge|📐",
    "density|ˈdensəti|n|tỉ trọng|The density is 750 kilograms per cubic meter.|Tỉ trọng là 750 kg/m³.|density profile|⚖️",
    "moisture content|ˈmɔɪstʃər ˈkɑːntent|n|độ ẩm|The moisture content is too high.|Độ ẩm quá cao.|MC|💧",
    "formaldehyde emission|fɔːrˈmældəhaɪd ɪˈmɪʃn|n|phát thải formaldehyde|The board meets E1 formaldehyde emission.|Tấm ván đạt chuẩn phát thải E1.|E0 / E1 / CARB P2|🌿",
    "delamination|diːˌlæməˈneɪʃn|n|tách lớp|We found delamination in the core.|Chúng tôi phát hiện tách lớp ở lõi.|blister|⚠️",
    "downtime|ˈdaʊntaɪm|n|thời gian dừng máy|Downtime was two hours yesterday.|Hôm qua dừng máy hai tiếng.|planned downtime|⏱️",
    "output|ˈaʊtpʊt|n|sản lượng|Our daily output is 900 cubic meters.|Sản lượng hằng ngày là 900 m³.|output target|📦",
    "spare part|sper pɑːrt|n|phụ tùng thay thế|We need a spare part for the refiner.|Chúng tôi cần phụ tùng cho máy nghiền.|spare parts list|🔩",
  ], [
    { id: "mdf-1", tv: "Giới thiệu dây chuyền sản xuất", t: "Introducing the production line", c: "Anh Hải dẫn đoàn khách đi tham quan dây chuyền MDF.", l: [
      "Hai|Welcome to our MDF plant. Our line produces about 900 cubic meters a day.|Chào mừng đến nhà máy MDF. Dây chuyền chúng tôi sản xuất khoảng 900 m³ mỗi ngày.",
      "Visitor|What thicknesses do you make?|Các anh sản xuất độ dày nào?",
      "Hai|From 2.5 to 25 millimeters. Most orders are 9, 12 and 18 millimeters.|Từ 2,5 đến 25 mm. Phần lớn đơn hàng là 9, 12 và 18 mm.",
      "Visitor|Is the press continuous?|Máy ép là loại liên tục à?",
      "Hai|Yes, it's a continuous press. It runs 24 hours a day, in three shifts.|Vâng, máy ép liên tục. Chạy 24 giờ mỗi ngày, ba ca.",
    ], ph: ["Our line produces about ... a day.|Dây chuyền sản xuất khoảng ... mỗi ngày.", "It runs 24 hours a day, in three shifts.|Chạy 24 giờ/ngày, ba ca.", "This is the ... section.|Đây là khu vực ..."], pr: [["Giới thiệu sản lượng và sản phẩm chính của nhà máy bạn.", "Our plant produces about 600 cubic meters of HDF a day. Our main products are 3 and 6 millimeter boards for flooring."]] },
    { id: "mdf-2", tv: "Mô tả quy trình công nghệ", t: "Describing the process", c: "Kỹ sư giải thích quy trình từ gỗ tròn đến tấm ván cho chuyên gia mới.", l: [
      "Engineer|First, the logs are debarked and chipped. Then the chips are washed.|Đầu tiên, gỗ tròn được bóc vỏ và băm dăm. Sau đó dăm được rửa.",
      "Engineer|Next, the chips are steamed and refined into fiber.|Tiếp theo, dăm được hấp và nghiền thành sợi.",
      "Expert|When is the resin added?|Keo được thêm vào khi nào?",
      "Engineer|In the blow line, after the refiner. Then the fiber is dried to about 10% moisture.|Ở ống thổi, sau máy nghiền. Rồi sợi được sấy đến độ ẩm khoảng 10%.",
      "Engineer|Finally, the mat is formed, pressed, cooled, sanded and cut to size.|Cuối cùng, thảm được rải, ép, làm nguội, chà nhám và cắt theo kích thước.",
    ], ph: ["First, ... Then, ... Next, ... Finally, ...|Đầu tiên... Sau đó... Tiếp theo... Cuối cùng...", "The chips are refined into fiber.|Dăm được nghiền thành sợi.", "The fiber is dried to ... moisture.|Sợi được sấy đến độ ẩm ..."], pr: [["Mô tả 4 bước chính của quy trình sản xuất ván.", "First, the logs are chipped. Next, the chips are refined into fiber. Then resin is added and the fiber is dried. Finally, the mat is pressed and sanded."]] },
    { id: "mdf-3", tv: "Báo cáo tình trạng thiết bị", t: "Reporting equipment status", c: "Giám sát ca báo cáo tình trạng máy móc trong buổi giao ca.", l: [
      "Supervisor|Line status: the press and the dryer are running normally.|Tình trạng dây chuyền: máy ép và máy sấy chạy bình thường.",
      "Supervisor|The refiner plates are worn. We should replace them this weekend.|Đĩa nghiền đã mòn. Chúng ta nên thay vào cuối tuần này.",
      "Manager|Do we have spare plates in stock?|Chúng ta có đĩa dự phòng trong kho không?",
      "Supervisor|Yes, we have one set. Also, sanding belt number 3 needs changing.|Có, chúng ta có một bộ. Ngoài ra, băng nhám số 3 cần thay.",
      "Manager|OK. Plan the work and tell me the downtime.|OK. Lập kế hoạch và báo tôi thời gian dừng máy.",
    ], ph: ["... is running normally.|... chạy bình thường.", "... is worn / damaged / leaking.|... bị mòn / hỏng / rò rỉ.", "We should replace it this weekend.|Chúng ta nên thay vào cuối tuần."], pr: [["Báo cáo tình trạng 2 thiết bị trong ca của bạn.", "The hot press is running normally. The forming station has a small air leak, so we will check it after lunch."]] },
    { id: "mdf-4", tv: "Trao đổi sự cố sản xuất", t: "Discussing a production problem", c: "Dây chuyền phải dừng vì sự cố; trưởng ca trao đổi với chuyên gia.", l: [
      "Shift leader|We had an emergency stop at 3 a.m. The mat broke before the press.|Lúc 3 giờ sáng chúng tôi phải dừng khẩn cấp. Thảm bị đứt trước máy ép.",
      "Expert|What was the reason?|Nguyên nhân là gì?",
      "Shift leader|We think the fiber was too wet. The dryer temperature dropped.|Chúng tôi nghĩ sợi quá ướt. Nhiệt độ máy sấy bị giảm.",
      "Expert|How long was the downtime?|Dừng máy bao lâu?",
      "Shift leader|About two hours. We cleaned the line and restarted at 5:10.|Khoảng hai tiếng. Chúng tôi vệ sinh dây chuyền và chạy lại lúc 5:10.",
    ], ph: ["We had an emergency stop at ...|Chúng tôi phải dừng khẩn cấp lúc ...", "We think the reason was ...|Chúng tôi nghĩ nguyên nhân là ...", "We restarted the line at ...|Chúng tôi chạy lại dây chuyền lúc ..."], pr: [["Báo cáo một sự cố: thời gian, nguyên nhân, thời gian dừng, hành động.", "At 10 a.m., the sanding line stopped because a belt broke. The downtime was 40 minutes. We replaced the belt and restarted."]] },
    { id: "mdf-5", tv: "Thảo luận chất lượng sản phẩm", t: "Discussing product quality", c: "QC và chuyên gia xem kết quả thử nghiệm của lô ván.", l: [
      "QC|Here are today's test results. The internal bond is 0.65 megapascals.|Đây là kết quả thử hôm nay. Độ bám dính nội là 0,65 MPa.",
      "Expert|That's good. What about thickness swelling?|Tốt. Còn độ trương nở chiều dày?",
      "QC|It's 9%, a little high. The standard is under 8% for this customer.|9%, hơi cao. Tiêu chuẩn của khách hàng này là dưới 8%.",
      "Expert|Let's increase the wax a little and test again.|Hãy tăng nhẹ lượng sáp và thử lại.",
      "QC|OK. We'll test samples every two hours.|Được. Chúng tôi sẽ thử mẫu mỗi hai tiếng.",
    ], ph: ["The result is within the standard.|Kết quả nằm trong tiêu chuẩn.", "It's a little high / low.|Hơi cao / thấp.", "Let's test again.|Hãy thử lại."], pr: [["Báo cáo kết quả 2 chỉ tiêu chất lượng và đề xuất hành động.", "The density is 760, which is OK. But the surface is rough, so I suggest checking the sanding belts."]] },
    { id: "mdf-6", tv: "Giao tiếp với chuyên gia nước ngoài", t: "Working with a foreign expert", c: "Ngày đầu chuyên gia châu Âu đến lắp đặt; phiên dịch vắng mặt.", l: [
      "Expert|Good morning. I'm Lukas, the installation engineer.|Chào buổi sáng. Tôi là Lukas, kỹ sư lắp đặt.",
      "Phuc|Welcome, Lukas. I'm Phuc, the maintenance leader. My English isn't perfect, so please speak slowly.|Chào Lukas. Tôi là Phúc, trưởng bảo trì. Tiếng Anh của tôi chưa tốt, xin nói chậm.",
      "Expert|No problem. Today we will check the hydraulic system.|Không sao. Hôm nay chúng ta kiểm tra hệ thống thủy lực.",
      "Phuc|Sorry, could you write down the pressure values?|Xin lỗi, anh có thể viết ra các giá trị áp suất không?",
      "Expert|Sure. 280 bar for the main cylinders.|Được. 280 bar cho xi lanh chính.",
    ], ph: ["Please speak slowly.|Xin nói chậm.", "Could you write it down?|Anh viết ra được không?", "Just to be clear, ...?|Để cho rõ, ...?"], pr: [["Tự giới thiệu với chuyên gia và nhờ họ nói chậm, viết ra số liệu.", "Hello, I'm Long, the production supervisor. Please speak slowly, and could you write down the important numbers?"]] },
    { id: "mdf-7", tv: "Báo cáo tiến độ công việc", t: "Reporting work progress", c: "Báo cáo tiến độ bảo trì lớn (shutdown) cho giám đốc.", l: [
      "Director|How is the shutdown going?|Đợt dừng máy bảo trì thế nào rồi?",
      "Leader|We've finished 70% of the work. The refiner plates are already replaced.|Chúng tôi đã xong 70%. Đĩa nghiền đã được thay.",
      "Director|What's left?|Còn lại gì?",
      "Leader|We haven't changed the press steel belt yet. It will take about 12 hours.|Chúng tôi chưa thay băng thép máy ép. Mất khoảng 12 tiếng.",
      "Director|Can we restart on Monday morning?|Thứ Hai sáng chạy lại được không?",
      "Leader|Yes, if the crane arrives on time.|Được, nếu xe cẩu đến đúng giờ.",
    ], ph: ["We've finished ...% of the work.|Chúng tôi đã xong ...% công việc.", "We haven't ... yet.|Chúng tôi chưa ...", "If ..., we will ...|Nếu ..., chúng tôi sẽ ..."], pr: [["Báo cáo tiến độ một công việc: đã xong, chưa xong, dự kiến.", "We've installed the new motor. We haven't tested it yet. If everything is OK, we will restart tomorrow."]] },
    { id: "mdf-8", tv: "Tiếp nhận hướng dẫn kỹ thuật", t: "Receiving technical instructions", c: "Chuyên gia hướng dẫn quy trình thay băng nhám an toàn.", l: [
      "Expert|Before you change the belt, stop the machine and lock out the power.|Trước khi thay băng, dừng máy và khóa nguồn điện.",
      "Tech|Lock out the power. OK. Then?|Khóa nguồn. Được. Sau đó?",
      "Expert|Release the tension, remove the old belt, and check the direction arrow on the new one.|Nhả lực căng, tháo băng cũ, và kiểm tra mũi tên chiều trên băng mới.",
      "Tech|Let me repeat: stop, lock out, release tension, remove, check the arrow.|Để tôi nhắc lại: dừng, khóa nguồn, nhả căng, tháo, kiểm tra mũi tên.",
      "Expert|Perfect. Never skip the lockout step.|Chính xác. Không bao giờ bỏ qua bước khóa nguồn.",
    ], ph: ["Let me repeat the steps.|Để tôi nhắc lại các bước.", "What should I do after that?|Sau đó tôi nên làm gì?", "Never skip ...|Không bao giờ bỏ qua ..."], pr: [["Nhắc lại một hướng dẫn kỹ thuật bạn vừa nhận để xác nhận.", "Let me repeat: first I stop the machine, then I lock out the power, and after that I change the filter."]] },
    { id: "mdf-9", tv: "Trao đổi trong cuộc họp", t: "Speaking in a meeting", c: "Họp sản xuất hằng tuần với ban giám đốc và chuyên gia.", l: [
      "Manager|Let's start. Lan, can you give us the production update?|Bắt đầu nào. Lan, chị cập nhật sản xuất nhé?",
      "Lan|Sure. Last week's output was 6,100 cubic meters, 3% above target.|Vâng. Sản lượng tuần trước 6.100 m³, vượt 3% kế hoạch.",
      "Expert|And the quality?|Còn chất lượng?",
      "Lan|The A-grade rate was 96%. The main defect was surface spots.|Tỉ lệ loại A là 96%. Lỗi chính là đốm bề mặt.",
      "Manager|What do you suggest?|Chị đề xuất gì?",
      "Lan|I suggest cleaning the forming head every shift.|Tôi đề xuất vệ sinh đầu rải mỗi ca.",
    ], ph: ["Last week's output was ...|Sản lượng tuần trước là ...", "...% above / below target.|...% trên / dưới kế hoạch.", "I suggest ...|Tôi đề xuất ..."], pr: [["Cập nhật sản xuất trong cuộc họp: sản lượng, chất lượng, đề xuất.", "Last week, our output was 5,800 cubic meters, 2% below target because of the dryer problem. I suggest checking the burner every day."]] },
  ]),
  track("office", "Office English", "Tiếng Anh văn phòng", "Giao tiếp, email, cuộc họp và công việc hành chính hằng ngày.", 30, [
    "deadline|ˈdedlaɪn|n|hạn chót|The deadline is Friday.|Hạn chót là thứ Sáu.|meet a deadline|📅",
    "attachment|əˈtætʃmənt|n|tệp đính kèm|Please see the attachment.|Vui lòng xem tệp đính kèm.||📎",
    "schedule|ˈskedʒuːl|n|lịch trình|Let me check my schedule.|Để tôi xem lịch.||🗓️",
    "photocopy|ˈfoʊtoʊkɑːpi|v|photo|Could you photocopy this?|Bạn photo cái này được không?||🖨️",
    "approve|əˈpruːv|v|phê duyệt|The manager approved the budget.|Quản lý đã duyệt ngân sách.||✅",
    "invoice|ˈɪnvɔɪs|n|hóa đơn|I sent the invoice yesterday.|Tôi đã gửi hóa đơn hôm qua.||🧾",
    "remind|rɪˈmaɪnd|v|nhắc nhở|Please remind me tomorrow.|Nhắc tôi ngày mai nhé.||🔔",
    "colleague|ˈkɑːliːɡ|n|đồng nghiệp|She's my colleague.|Cô ấy là đồng nghiệp của tôi.||👥",
  ], [
    { id: "office-1", tv: "Nhờ đồng nghiệp giúp", t: "Asking a colleague for help", c: "Bạn cần đồng nghiệp gửi lại một file.", l: ["You|Hi Mai, are you busy?|Chào Mai, bạn bận không?", "Mai|Not really. What's up?|Không lắm. Có gì vậy?", "You|Could you send me the sales report again? I can't find it.|Bạn gửi lại báo cáo bán hàng giúp mình được không? Mình không tìm thấy.", "Mai|Sure, I'll send it in five minutes.|Được, 5 phút nữa mình gửi."], ph: ["Could you ... for me?|Bạn ... giúp tôi được không?", "I can't find ...|Tôi không tìm thấy ..."], pr: [["Nhờ đồng nghiệp in giúp tài liệu.", "Could you print this document for me, please? My printer isn't working."]] },
    { id: "office-2", tv: "Xin nghỉ phép", t: "Asking for leave", c: "Bạn xin quản lý nghỉ một ngày.", l: ["You|Excuse me, do you have a minute?|Xin lỗi, anh có rảnh một phút không?", "Boss|Sure. What is it?|Được. Chuyện gì vậy?", "You|Could I take a day off next Friday? I have a family event.|Tôi xin nghỉ thứ Sáu tới được không? Tôi có việc gia đình.", "Boss|That's fine. Please finish the report before you go.|Được. Hãy hoàn thành báo cáo trước khi nghỉ."], ph: ["Could I take a day off ...?|Tôi xin nghỉ ... được không?", "Do you have a minute?|Anh có rảnh một phút không?"], pr: [["Xin nghỉ buổi chiều để đi khám bệnh.", "Could I leave early this afternoon? I have a doctor's appointment at 3."]] },
    { id: "office-3", tv: "Nhắc hạn chót qua email", t: "A deadline reminder email", c: "Bạn viết email ngắn nhắc đồng nghiệp gửi số liệu.", l: ["Email|Hi Tom, just a quick reminder about the budget figures.|Chào Tom, nhắc nhanh về số liệu ngân sách.", "Email|Could you send them to me by Thursday noon?|Bạn gửi cho mình trước trưa thứ Năm được không?", "Email|Thanks a lot. Best regards, Linh.|Cảm ơn nhiều. Trân trọng, Linh."], ph: ["Just a quick reminder about ...|Nhắc nhanh về ...", "Could you send it by ...?|Bạn gửi trước ... được không?"], pr: [["Viết/nói 2 câu nhắc đồng nghiệp nộp báo cáo trước thứ Sáu.", "Just a quick reminder about the monthly report. Could you send it to me by Friday?"]] },
  ]),
  track("technical", "Technical English", "Tiếng Anh kỹ thuật", "Đọc thông số, mô tả thiết bị, hướng dẫn vận hành cơ bản.", 60, [
    "specification|ˌspesɪfɪˈkeɪʃn|n|thông số kỹ thuật|Check the specifications first.|Kiểm tra thông số trước.|specs|📋",
    "voltage|ˈvoʊltɪdʒ|n|điện áp|The voltage is 380 volts.|Điện áp là 380 V.||⚡",
    "pressure|ˈpreʃər|n|áp suất|The pressure is too low.|Áp suất quá thấp.||🎚️",
    "temperature|ˈtemprətʃər|n|nhiệt độ|Keep the temperature below 60 degrees.|Giữ nhiệt độ dưới 60 độ.||🌡️",
    "adjust|əˈdʒʌst|v|điều chỉnh|Adjust the speed slowly.|Điều chỉnh tốc độ từ từ.||🔧",
    "install|ɪnˈstɔːl|v|lắp đặt|We installed the new pump.|Chúng tôi đã lắp bơm mới.||🛠️",
    "drawing|ˈdrɔːɪŋ|n|bản vẽ|Please check the drawing.|Vui lòng kiểm tra bản vẽ.||📐",
    "manual|ˈmænjuəl|n|sách hướng dẫn|It's in the operating manual.|Có trong sách hướng dẫn vận hành.||📘",
  ], [
    { id: "tech-1", tv: "Đọc thông số thiết bị", t: "Reading equipment specs", c: "Bạn đọc thông số động cơ cho nhà cung cấp qua điện thoại.", l: ["Supplier|What are the motor specs?|Thông số động cơ là gì?", "You|It's 55 kilowatts, 380 volts, 1,480 rpm.|55 kW, 380 V, 1.480 vòng/phút.", "Supplier|Is it 50 or 60 hertz?|50 hay 60 Hz?", "You|50 hertz.|50 Hz."], ph: ["It's ... kilowatts.|Công suất ... kW.", "rpm = revolutions per minute|vòng/phút"], pr: [["Đọc thông số: 7.5 kW, 220 V, 2,900 rpm.", "It's 7.5 kilowatts, 220 volts, and 2,900 rpm."]] },
    { id: "tech-2", tv: "Hướng dẫn vận hành", t: "Giving operating instructions", c: "Bạn hướng dẫn công nhân mới khởi động máy.", l: ["You|First, check the oil level. Then turn on the main switch.|Đầu tiên kiểm tra mức dầu. Sau đó bật công tắc chính.", "Worker|And then?|Rồi sao nữa?", "You|Press the green button and wait for 30 seconds before loading.|Nhấn nút xanh và đợi 30 giây trước khi nạp liệu."], ph: ["First, ... Then, ...|Đầu tiên ... Sau đó ...", "Wait for ... before ...|Đợi ... trước khi ..."], pr: [["Hướng dẫn 3 bước tắt máy an toàn.", "First, stop feeding material. Then press the red button. Finally, turn off the main switch."]] },
    { id: "tech-3", tv: "Hỏi về bản vẽ", t: "Asking about a drawing", c: "Bạn hỏi kỹ sư thiết kế về một chi tiết trên bản vẽ.", l: ["You|Excuse me, what does this symbol mean on the drawing?|Xin lỗi, ký hiệu này trên bản vẽ nghĩa là gì?", "Engineer|It means the surface must be ground.|Nghĩa là bề mặt phải được mài.", "You|And what's the tolerance here?|Còn dung sai ở đây là bao nhiêu?", "Engineer|Plus or minus 0.05 millimeters.|Cộng trừ 0,05 mm."], ph: ["What does this symbol mean?|Ký hiệu này nghĩa là gì?", "What's the tolerance?|Dung sai là bao nhiêu?"], pr: [["Hỏi về kích thước và vật liệu trên bản vẽ.", "What's the length of this part, and what material is it?"]] },
  ]),
  track("production", "Production English", "Tiếng Anh sản xuất", "Kế hoạch sản xuất, sản lượng, ca làm việc và an toàn.", 60, [
    "shift|ʃɪft|n|ca làm việc|I work the night shift.|Tôi làm ca đêm.|day shift|🌙",
    "target|ˈtɑːrɡɪt|n|mục tiêu, chỉ tiêu|We reached our target.|Chúng tôi đạt chỉ tiêu.||🎯",
    "batch|bætʃ|n|lô (sản xuất)|This batch is ready.|Lô này đã sẵn sàng.|batch number|📦",
    "assembly line|əˈsembli laɪn|n|dây chuyền lắp ráp|She works on the assembly line.|Cô ấy làm ở dây chuyền lắp ráp.||🏭",
    "safety helmet|ˈseɪfti ˈhelmɪt|n|mũ bảo hộ|Wear your safety helmet.|Đội mũ bảo hộ vào.|PPE|⛑️",
    "efficiency|ɪˈfɪʃnsi|n|hiệu suất|We need to improve efficiency.|Chúng ta cần cải thiện hiệu suất.||📈",
    "scrap|skræp|n|phế phẩm|The scrap rate is 2%.|Tỉ lệ phế phẩm là 2%.||🗑️",
    "warehouse|ˈwerhaʊs|n|kho|Move the pallets to the warehouse.|Chuyển pallet vào kho.||🏬",
  ], [
    { id: "prod-1", tv: "Họp đầu ca", t: "Shift briefing", c: "Trưởng ca phổ biến kế hoạch đầu ca.", l: ["Leader|Good morning, team. Today's target is 1,200 units.|Chào cả đội. Chỉ tiêu hôm nay là 1.200 sản phẩm.", "Leader|Line 2 will make the new model. Please follow the new work instructions.|Dây chuyền 2 làm mẫu mới. Hãy làm theo hướng dẫn công việc mới.", "Worker|What time is the break?|Mấy giờ nghỉ giải lao?", "Leader|At 10 and at 3. And remember: safety first.|Lúc 10 giờ và 3 giờ. Và nhớ: an toàn là trên hết."], ph: ["Today's target is ...|Chỉ tiêu hôm nay là ...", "Please follow ...|Hãy làm theo ..."], pr: [["Phổ biến chỉ tiêu và một lưu ý an toàn đầu ca.", "Today's target is 800 units. Please wear gloves when you handle the boards."]] },
    { id: "prod-2", tv: "Báo cáo sản lượng cuối ca", t: "End-of-shift report", c: "Bạn báo cáo kết quả ca cho quản lý.", l: ["Manager|How was the shift?|Ca làm thế nào?", "You|We made 1,150 units, 50 below target.|Chúng tôi làm được 1.150, thiếu 50 so với chỉ tiêu.", "Manager|Why?|Tại sao?", "You|The machine stopped for 30 minutes because of a jam.|Máy dừng 30 phút vì kẹt liệu."], ph: ["We made ... units.|Chúng tôi làm được ... sản phẩm.", "... below / above target|thấp hơn / cao hơn chỉ tiêu ..."], pr: [["Báo cáo sản lượng ca và nguyên nhân chênh lệch.", "We produced 950 units, 5% above target, because the new mold worked well."]] },
    { id: "prod-3", tv: "Nhắc nhở an toàn", t: "Safety reminder", c: "Bạn nhắc một công nhân không đội mũ bảo hộ.", l: ["You|Excuse me, where's your safety helmet?|Xin lỗi, mũ bảo hộ của anh đâu?", "Worker|Sorry, I left it in the locker.|Xin lỗi, tôi để trong tủ.", "You|Please get it now. You can't work here without it.|Hãy lấy ngay. Anh không thể làm việc ở đây mà không có nó."], ph: ["You can't ... without ...|Anh không thể ... mà không có ...", "Please wear ...|Hãy mang/đội ..."], pr: [["Nhắc nhở lịch sự một người không đeo kính bảo hộ.", "Excuse me, please wear your safety glasses. It's required in this area."]] },
  ]),
  track("management", "Management English", "Tiếng Anh quản lý", "Giao việc, đánh giá, phản hồi và điều hành cuộc họp.", 90, [
    "delegate|ˈdelɪɡeɪt|v|ủy quyền, giao việc|A good manager delegates tasks.|Quản lý giỏi biết giao việc.||🤝",
    "feedback|ˈfiːdbæk|n|phản hồi|Thank you for your feedback.|Cảm ơn phản hồi của bạn.|give feedback|💬",
    "priority|praɪˈɔːrəti|n|ưu tiên|Safety is our top priority.|An toàn là ưu tiên hàng đầu.||⭐",
    "budget|ˈbʌdʒɪt|n|ngân sách|We are within budget.|Chúng ta trong ngân sách.||💰",
    "performance|pərˈfɔːrməns|n|hiệu quả làm việc|Her performance is excellent.|Hiệu quả làm việc của cô ấy rất tốt.||📊",
    "agenda|əˈdʒendə|n|chương trình họp|Let's look at the agenda.|Hãy xem chương trình họp.||📝",
    "responsible|rɪˈspɑːnsəbl|adj|chịu trách nhiệm|Who is responsible for this?|Ai chịu trách nhiệm việc này?||🧑‍💼",
    "improvement|ɪmˈpruːvmənt|n|sự cải tiến|We need continuous improvement.|Chúng ta cần cải tiến liên tục.||📈",
  ], [
    { id: "mgmt-1", tv: "Giao việc cho nhân viên", t: "Delegating a task", c: "Bạn giao một nhiệm vụ mới cho trưởng nhóm.", l: ["You|Minh, I'd like you to lead the new safety training.|Minh, tôi muốn anh phụ trách khóa đào tạo an toàn mới.", "Minh|Sure. When is the deadline?|Được. Hạn chót khi nào?", "You|By the end of the month. Let me know if you need any support.|Trước cuối tháng. Cho tôi biết nếu cần hỗ trợ."], ph: ["I'd like you to ...|Tôi muốn anh/chị ...", "Let me know if you need ...|Cho tôi biết nếu cần ..."], pr: [["Giao cho nhân viên chuẩn bị báo cáo, nêu hạn chót.", "I'd like you to prepare the quality report. Could you finish it by Wednesday?"]] },
    { id: "mgmt-2", tv: "Phản hồi tích cực và góp ý", t: "Giving feedback", c: "Bạn nhận xét công việc của một nhân viên.", l: ["You|Hoa, you did a great job on the customer visit.|Hoa, em đã làm rất tốt buổi đón khách.", "Hoa|Thank you!|Cảm ơn anh!", "You|One suggestion: next time, please send the agenda a day earlier.|Một góp ý: lần sau hãy gửi chương trình sớm hơn một ngày."], ph: ["You did a great job on ...|Bạn đã làm rất tốt ...", "One suggestion: ...|Một góp ý: ..."], pr: [["Khen một nhân viên và góp ý một điểm cần cải thiện.", "You did a great job on the report. One suggestion: please add more charts next time."]] },
    { id: "mgmt-3", tv: "Điều hành cuộc họp", t: "Chairing a meeting", c: "Bạn mở đầu và kết thúc cuộc họp.", l: ["You|Good morning, everyone. Let's start. We have three items on the agenda.|Chào mọi người. Bắt đầu nhé. Hôm nay có ba nội dung.", "You|First, last month's results. Second, the new budget. Third, any other business.|Thứ nhất, kết quả tháng trước. Thứ hai, ngân sách mới. Thứ ba, các vấn đề khác.", "You|To sum up: Lan will update the plan and we'll meet again next Monday.|Tóm lại: Lan sẽ cập nhật kế hoạch và chúng ta họp lại thứ Hai tới."], ph: ["Let's start.|Bắt đầu nhé.", "We have ... items on the agenda.|Chúng ta có ... nội dung.", "To sum up, ...|Tóm lại, ..."], pr: [["Mở đầu cuộc họp với 2 nội dung.", "Good morning, everyone. Let's start. Today we have two items: the production plan and the new safety rules."]] },
  ]),
  track("maintenance", "Equipment maintenance English", "Tiếng Anh bảo trì thiết bị", "Bảo trì phòng ngừa, sửa chữa, phụ tùng và an toàn khi bảo trì.", 60, [
    "preventive maintenance|prɪˈventɪv ˈmeɪntənəns|n|bảo trì phòng ngừa|We do preventive maintenance every month.|Chúng tôi bảo trì phòng ngừa hằng tháng.|PM|🛠️",
    "breakdown|ˈbreɪkdaʊn|n|sự cố hỏng máy|We had a breakdown on Line 1.|Dây chuyền 1 bị hỏng máy.||💥",
    "bearing|ˈberɪŋ|n|vòng bi|The bearing is noisy.|Vòng bi bị kêu.||⚙️",
    "lubricate|ˈluːbrɪkeɪt|v|bôi trơn|Lubricate the chain every week.|Bôi trơn xích hằng tuần.||🛢️",
    "leak|liːk|n/v|rò rỉ|There's an oil leak under the pump.|Có rò rỉ dầu dưới bơm.||💧",
    "replace|rɪˈpleɪs|v|thay thế|We need to replace the seal.|Cần thay phớt.||🔄",
    "lockout|ˈlɑːkaʊt|n|khóa nguồn an toàn|Always do lockout before repair.|Luôn khóa nguồn trước khi sửa.|lockout/tagout|🔒",
    "worn|wɔːrn|adj|bị mòn|The belt is worn.|Dây đai bị mòn.||🪫",
  ], [
    { id: "mt-1", tv: "Báo hỏng máy", t: "Reporting a breakdown", c: "Công nhân báo kỹ thuật viên về máy bơm.", l: ["Operator|The pump is making a strange noise and it's very hot.|Máy bơm kêu lạ và rất nóng.", "Tech|When did it start?|Bắt đầu khi nào?", "Operator|About an hour ago.|Khoảng một tiếng trước.", "Tech|Stop it now. I think the bearing is damaged.|Dừng ngay. Tôi nghĩ vòng bi bị hỏng."], ph: ["It's making a strange noise.|Nó kêu lạ.", "I think ... is damaged.|Tôi nghĩ ... bị hỏng."], pr: [["Báo hỏng một thiết bị: dấu hiệu, thời gian.", "The conveyor is vibrating a lot. It started this morning."]] },
    { id: "mt-2", tv: "Đặt phụ tùng", t: "Ordering spare parts", c: "Bạn gọi nhà cung cấp đặt vòng bi.", l: ["You|Hi, I'd like to order two bearings, part number SKF 6310.|Chào, tôi muốn đặt hai vòng bi, mã SKF 6310.", "Supplier|We have them in stock. When do you need them?|Chúng tôi có sẵn. Khi nào anh cần?", "You|As soon as possible. Can you deliver tomorrow?|Càng sớm càng tốt. Mai giao được không?"], ph: ["part number ...|mã phụ tùng ...", "as soon as possible|càng sớm càng tốt"], pr: [["Đặt 1 phụ tùng, đọc mã và hỏi thời gian giao.", "I'd like to order one V-belt, part number B-52. When can you deliver it?"]] },
    { id: "mt-3", tv: "Kế hoạch bảo trì phòng ngừa", t: "Preventive maintenance plan", c: "Trao đổi kế hoạch bảo trì tuần tới.", l: ["Leader|Next week, we'll do PM on the sanding machine.|Tuần tới chúng ta bảo trì phòng ngừa máy chà nhám.", "Tech|What do we need to check?|Cần kiểm tra những gì?", "Leader|Check the bearings, lubricate the chains and replace any worn belts.|Kiểm tra vòng bi, bôi trơn xích và thay dây đai mòn."], ph: ["We'll do PM on ...|Chúng ta sẽ bảo trì ...", "Check ..., lubricate ..., replace ...|Kiểm tra ..., bôi trơn ..., thay ..."], pr: [["Nêu 3 việc trong kế hoạch bảo trì.", "We will check the motor, clean the filter and lubricate the gears."]] },
  ]),
  track("qaqc", "QA/QC English", "Tiếng Anh kiểm soát chất lượng QA/QC", "Kiểm tra, tiêu chuẩn, lỗi sản phẩm, báo cáo và hành động khắc phục.", 60, [
    "inspection|ɪnˈspekʃn|n|sự kiểm tra|The final inspection is at 4 p.m.|Kiểm tra cuối lúc 4 giờ chiều.||🔍",
    "defect|ˈdiːfekt|n|lỗi|We found three defects.|Chúng tôi phát hiện ba lỗi.|defect rate|❌",
    "standard|ˈstændərd|n|tiêu chuẩn|It meets the standard.|Nó đạt tiêu chuẩn.||📏",
    "sample|ˈsæmpl|n|mẫu|We test five samples per batch.|Chúng tôi thử năm mẫu mỗi lô.||🧪",
    "reject|rɪˈdʒekt|v|loại bỏ|We rejected 20 pieces.|Chúng tôi loại 20 sản phẩm.||🚫",
    "root cause|ruːt kɔːz|n|nguyên nhân gốc|What's the root cause?|Nguyên nhân gốc là gì?||🌱",
    "corrective action|kəˈrektɪv ˈækʃn|n|hành động khắc phục|We took corrective action.|Chúng tôi đã khắc phục.|CAPA|🛠️",
    "within tolerance|wɪˈðɪn ˈtɑːlərəns|phr|trong dung sai|All parts are within tolerance.|Mọi chi tiết đều trong dung sai.||✅",
  ], [
    { id: "qc-1", tv: "Báo cáo kết quả kiểm tra", t: "Inspection results", c: "QC báo cáo cho trưởng bộ phận.", l: ["QC|We inspected 200 pieces. 194 passed and 6 were rejected.|Chúng tôi kiểm 200 sản phẩm. 194 đạt và 6 bị loại.", "Manager|What were the defects?|Lỗi gì vậy?", "QC|Mainly scratches on the surface.|Chủ yếu trầy bề mặt.", "Manager|OK. Please find the root cause.|OK. Hãy tìm nguyên nhân gốc."], ph: ["... passed and ... were rejected.|... đạt và ... bị loại.", "The main defect was ...|Lỗi chính là ..."], pr: [["Báo cáo kết quả kiểm tra một lô hàng.", "We checked 50 samples. All were within tolerance except two with edge chipping."]] },
    { id: "qc-2", tv: "Tìm nguyên nhân và khắc phục", t: "Root cause and corrective action", c: "Thảo luận nguyên nhân gốc với sản xuất.", l: ["QC|The scratches come from the conveyor rollers.|Vết trầy do con lăn băng tải.", "Production|How do you know?|Sao anh biết?", "QC|We found glue on the rollers. As a corrective action, we'll clean them every shift.|Chúng tôi thấy keo dính trên con lăn. Biện pháp khắc phục: vệ sinh mỗi ca."], ph: ["The root cause is ...|Nguyên nhân gốc là ...", "As a corrective action, we will ...|Biện pháp khắc phục, chúng tôi sẽ ..."], pr: [["Nêu nguyên nhân gốc và hành động khắc phục cho một lỗi.", "The root cause is a worn blade. As a corrective action, we will change the blade every 8 hours."]] },
    { id: "qc-3", tv: "Tiếp khách hàng kiểm hàng", t: "Customer inspection visit", c: "Khách hàng đến kiểm hàng trước khi xuất.", l: ["Customer|Can I see your inspection records?|Tôi xem hồ sơ kiểm tra được không?", "QC|Of course. Here are the records for this order.|Tất nhiên. Đây là hồ sơ của đơn hàng này.", "Customer|How many samples do you check?|Các anh kiểm bao nhiêu mẫu?", "QC|We follow AQL 2.5, so we check 125 pieces for this lot.|Chúng tôi theo AQL 2.5, nên kiểm 125 sản phẩm cho lô này."], ph: ["Here are the records for ...|Đây là hồ sơ của ...", "We follow ... standard.|Chúng tôi theo tiêu chuẩn ..."], pr: [["Giải thích cách bạn lấy mẫu kiểm tra.", "We take 10 samples from each batch and check the size, color and surface."]] },
  ]),
  track("business", "Business English", "Tiếng Anh kinh doanh", "Chào hàng, báo giá, đàm phán, theo dõi đơn hàng với khách quốc tế.", 90, [
    "quotation|kwoʊˈteɪʃn|n|báo giá|I'll send you a quotation today.|Hôm nay tôi gửi báo giá.|quote|💲",
    "order|ˈɔːrdər|n|đơn hàng|Thank you for your order.|Cảm ơn đơn hàng của anh.|place an order|🧾",
    "shipment|ˈʃɪpmənt|n|lô hàng|The shipment leaves on Monday.|Lô hàng đi thứ Hai.||🚢",
    "lead time|liːd taɪm|n|thời gian sản xuất/giao|Our lead time is four weeks.|Thời gian giao là bốn tuần.||⏳",
    "contract|ˈkɑːntrækt|n|hợp đồng|Please sign the contract.|Vui lòng ký hợp đồng.||✍️",
    "competitor|kəmˈpetɪtər|n|đối thủ cạnh tranh|Our competitor's price is lower.|Giá đối thủ thấp hơn.||🏁",
    "market|ˈmɑːrkɪt|n|thị trường|We export to the Japanese market.|Chúng tôi xuất sang thị trường Nhật.||🌏",
    "follow up|ˈfɑːloʊ ʌp|v|theo dõi, liên hệ lại|I'm following up on my email.|Tôi liên hệ lại về email trước.||🔁",
  ], [
    { id: "biz-1", tv: "Chào hàng cho khách mới", t: "Pitching to a new customer", c: "Gặp khách hàng mới tại hội chợ.", l: ["You|Hello, welcome to our booth. We're a furniture manufacturer from Vietnam.|Chào mừng đến gian hàng. Chúng tôi là nhà sản xuất nội thất từ Việt Nam.", "Buyer|What do you make?|Các anh sản xuất gì?", "You|Mainly kitchen cabinets and wardrobes. We export to Japan and Australia.|Chủ yếu tủ bếp và tủ áo. Chúng tôi xuất sang Nhật và Úc.", "Buyer|Interesting. Do you have a catalog?|Thú vị. Có catalog không?"], ph: ["We're a ... manufacturer from ...|Chúng tôi là nhà sản xuất ... từ ...", "We export to ...|Chúng tôi xuất khẩu sang ..."], pr: [["Giới thiệu công ty và sản phẩm trong 3 câu.", "We are a wood panel manufacturer from Vietnam. We make MDF and HDF. We export to 10 countries."]] },
    { id: "biz-2", tv: "Báo giá và thời gian giao", t: "Price and lead time", c: "Khách hỏi giá và thời gian giao hàng.", l: ["Buyer|What's your price for 18 mm MDF?|Giá MDF 18 mm của anh bao nhiêu?", "You|It's 245 dollars per cubic meter, FOB Ho Chi Minh City.|245 đô/m³, FOB TP.HCM.", "Buyer|And the lead time?|Còn thời gian giao?", "You|About three weeks after we receive the deposit.|Khoảng ba tuần sau khi nhận tiền đặt cọc."], ph: ["It's ... per ...|Giá ... mỗi ...", "... after we receive the deposit|... sau khi nhận đặt cọc"], pr: [["Báo giá một sản phẩm và thời gian giao.", "The price is 12 dollars per piece, and the lead time is 30 days."]] },
    { id: "biz-3", tv: "Theo dõi đơn hàng", t: "Following up an order", c: "Bạn gọi lại cho khách sau khi gửi báo giá.", l: ["You|Hi Mr. Lee, I'm following up on the quotation I sent last week.|Chào ông Lee, tôi liên hệ lại về báo giá tuần trước.", "Buyer|Yes, we're still comparing prices.|Vâng, chúng tôi vẫn đang so sánh giá.", "You|I understand. If you order before the end of the month, we can offer free samples.|Tôi hiểu. Nếu ông đặt trước cuối tháng, chúng tôi tặng mẫu miễn phí."], ph: ["I'm following up on ...|Tôi liên hệ lại về ...", "If you order before ..., we can ...|Nếu đặt trước ..., chúng tôi có thể ..."], pr: [["Gọi lại khách hàng về báo giá và đưa ưu đãi.", "Hi, I'm following up on our quotation. If you confirm this week, we can deliver earlier."]] },
  ]),
];

export const getTrack = (id: string) => TRACKS.find((t) => t.id === id);
