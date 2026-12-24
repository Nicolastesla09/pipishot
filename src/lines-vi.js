// Vietnamese lines, written for Vietnamese ears rather than translated. One line per row.
const rows = (text) => text.trim().split('\n')

export const chatter = {
  moodComic: rows(`
Con vịt hả? Ờ, con vịt thiệt.
Con bồ câu kia có ý kiến kìa.
Cuộn giấy cũng bỏ mình mà đi.
Hôm nay có khán giả. Áp lực ghê.
Đẹp trai mà tè cũng đẹp.
Cho xin hồi trống đi nhạc công!
Chuyện nghiêm túc, cấm cười.
Cười là lệch tia đó nha.
Vịt chấm sáu điểm. Hơi ác.
Con chim đó đang ghi biên bản.
Phòng vui. Tè trật còn vui hơn.
Tưởng đâu mình đóng hài Tết.
Lăn qua chỗ khác, có người rồi.
Quạc cái gì mà quạc?
Hôm nay tè có vũ đạo.
Sàn này coi hài quen rồi.
Đừng nhìn nữa, quản lý lông vũ.
Giờ giải lao đỉnh nhất đời.
Có té thì cắt khúc đó giùm.
Tia này biết canh nhịp hài.
Xuất sắc, tuyệt vời, ướt nhẹp.
Ai đặt bài nhạc xập xình vậy?
Vào đây vừa tè vừa tấu hài.
Ai mất vịt lên quầy nhận nha.
Giỡn hoài, bàng quang nó giận.
`),
  moodCalm: rows(`
Hít vào. Thở ra. Róc rách.
Chỉ có mình với hạt bụi bay.
Yên quá. Muốn dọn vô ở luôn.
Không họp, không tin nhắn. Sướng.
Chậm mà chắc. Chắc mà trúng.
Nắng chiếu góc này đẹp ghê.
Bàng quang hôm nay cũng thiền.
Từng giọt một. Thương lắm.
Bình yên là khi có bồn sứ.
Không gì gấp. Trừ chuyện này.
Nghe được cả tiếng mình nghĩ.
Đường cong hiền, tâm cũng hiền.
Hôm nay mình với sàn làm hòa.
À... tới khúc hay rồi đây.
Gió lặng, tay vững.
Ai hỏi thì nói mình đang thiền.
Hạt bụi còn chẳng vội.
Thở nhẹ. Nhìn bồn. Buông.
Thêm tiếng sáo trúc nữa là đủ.
Người an thì gạch sạch.
Nhịp tim nói: ngủ trưa đi.
Không ai biết mình ở đây. Tuyệt.
Hãy như nước. Ờ thì nước này nè.
Khỏe. Khỏe lắm. Khỏe thiệt.
Cứ từ từ, bồn cầu nó chờ được.
`),
  moodSad: rows(`
Tới giọt nước cũng bỏ mình đi.
Thứ gì mình thương cũng trôi hết.
Trời mưa. Mình cũng mưa.
Cái đèn kia gắng quá. Mình cũng vậy.
Vĩnh biệt ly cà phê sáng.
Chưa ai từng vỗ tay cho mình.
Bồn trống rỗng. Giống ví mình.
Mới xa mà đã nhớ ly nước rồi.
Một giọt lẻ loi trên gạch.
Tia ngắn như giấc mơ mua nhà.
Chập chờn như động lực đi làm.
Hồi xưa mình bắn trúng lắm.
Cánh hoa còn được đi đâu tùy ý.
Nhạc buồn, bàng quang yếu.
Có giọt tới nơi, có giọt lạc lối.
Thứ Hai sống trong thận mình.
Muốn khóc mà phải tiết kiệm nước.
Bình cạn dần. Tuổi trẻ cũng vậy.
Người ta chê mình ngắm dở.
Phòng vắng. Tiếng tè vang xa.
Ít ra cái sàn còn chịu mình.
Bay lên rồi cũng rớt ra ngoài.
Về nhà làm thơ. Thơ dở.
Gạch lạnh. Lương còn lạnh hơn.
Giật nước cuốn luôn hy vọng đi.
`),
  moodHorror: rows(`
Cái bóng vừa vẫy tay hả?
Nói khẽ thôi. Nó nghe đó.
Mấy con mắt kia ai mời vậy?
Đừng nhìn góc phòng. Tè thôi.
Đèn chớp. Mình đâu có chớp.
Cái gì kẽo kẹt? Không phải gối mình.
Lạy trời đó là tiếng ống nước.
Mình vô đây một mình. Hình như vậy.
Tè nhanh thì nó bắt không kịp.
Suỵt. Tè chế độ rón rén.
Tăng ca gì mà lâu dữ vậy trời.
Bàng quang tự khóa van luôn rồi.
Ai đó? Có người! CÓ NGƯỜI!
Cái bồn vừa kêu tên mình.
Ngoại dặn đừng tè sau nửa đêm.
Bóng mình hả? Mình đứng đây mà.
Bình tĩnh. Ngắm chuẩn. Rồi chạy.
Cống nó đang ngân nga kìa.
Kẹt cửa phát nữa là mình đi ngang.
Ma thì đâu có văng nước, ha?
Nhất quyết không quay lưng lại.
Phòng ghê. Nhưng mắc quá rồi.
Mẹ ơi, bồn cầu nó nhìn con.
Lạnh gáy. Ấm chân. Thôi xong.
Lẹ lên, nó xếp hàng bây giờ.
`),
  confused: rows(`
Ủa, đi đâu hết rồi?
Khoan. Nước đâu?
Cái này có chỉnh chuẩn chưa vậy?
Có gì sai sai. Chắc là mình.
Trong đầu nó đâu có vậy.
Lên rồi xuống... xuống đâu?
Bồn cầu biết đi hả? Hỏi giùm bạn.
Phòng vừa xoay phải không?
Toán lớp chín bỏ mình rồi.
Đang tải... không tìm thấy bồn.
Mình cầm ngược hả?
Mỗi giọt một chí hướng.
Để nheo mắt thêm chút coi.
Đứng yên mà cũng lạc đường.
Ống nước kiểu gì vậy trời?
Thú vị. Trật, nhưng thú vị.
Ai vẽ giùm cái sơ đồ đi.
Vòng vòng hoài không vô.
Hay là cái bồn bên kia?
Khoan khoan, tính lại đã.
Ủa alo?
`),
  accurate: rows(`
Ngon. Ngon lành cành đào.
Đúng bài rồi đó.
Rồi rồi, vô guồng rồi!
Giữ yên. Đừng nhúc nhích sợi tóc.
Chuẩn không cần chỉnh!
Nghe róc rách là biết trúng.
Đường cong này đáng đóng khung.
Nín thở. Đang đẹp.
Khóa mục tiêu. Khóa chặt.
Làm vầy cả ngày cũng được.
Bài bản như sách giáo khoa.
Giữa hồng tâm luôn!
Đúng đúng đúng đúng đúng.
Vững như bàn thạch, rỉ nước.
Mượt như nhung.
Không ai được đụng gì hết!
Nghe tiếng tõm chưa? Sướng tai.
Rót trà cũng không khéo bằng.
Tay nghề gia truyền đó.
Đều đều vậy nha con.
Trúng phóc!
`),
  boss: rows(`
Sếp kìa. Làm tỉnh nha.
Chào sếp. Gạch đẹp ha sếp.
Suỵt. Giả bộ bận đi.
Đừng nhìn vào mắt sếp.
Sao sếp vô đúng lúc này?
Chờ sếp quay đi. Kiên nhẫn.
Giả bộ đang rửa tay.
Rồi, đánh giá KPI ngay bồn tiểu.
Sếp bấm giờ giải lao đó.
Có hỏi thì nói em đang họp.
Chế độ tàng hình: bật.
Nhân vật lớn đã tới.
Im im, lén lén.
Sếp không nhìn thì mình ngắm.
Giờ này có tính lương không ta?
Trời ơi, đúng ổng.
Cười. Gật đầu. Nhịn.
Hôm bữa đòi báo cáo, giờ tới đây.
Mắt canh lưng sếp, tay canh bồn.
Không cử động mạnh.
Ban giám đốc đã vào phòng.
`),
  bossAsk: rows(`
Anh hỏi nhanh cái này thôi.
Mai đi làm sớm nha em.
Báo cáo xong chưa em?
Trả lời khách chưa em?
Tối nay ở lại chút được không?
Số liệu quý ba đâu rồi em?
Em rảnh năm phút không? Ngay bây giờ?
Mail anh gửi em đọc chưa? Cả sáu cái?
Ai dời cuộc họp thứ Hai vậy?
Trưa nay có slide được không em?
Ủa em đang họp mà?
Chấm công chưa em?
Việc nhỏ hôm qua tới đâu rồi?
Sao máy in lại khóc nữa rồi?
Thứ Bảy rảnh không? Hỏi chơi thôi.
Đặt bánh sinh nhật cho nhóm chưa?
Ngân sách còn là ngân sách không em?
Cho cái logo to lên chút nha?
Lần này em tắt mic chưa đó?
Ai đặt phòng họp lớn vậy em?
Có vướng gì không? Ngoài anh ra?
Kèm bạn thực tập giùm anh nha?
Khách chịu bản số chín chưa em?
`),
  bossBlock: rows(`
Có gì đâu mà nhìn sếp ơi.
Sếp nhìn thẳng giùm em.
Đứng im! Sếp đang nhìn!
Khoan, sếp đang soi.
Dạ, em ngắm gạch thôi ạ.
Em đang nghỉ đúng luật nha!
Quay đi sếp ơi, năn nỉ.
Sếp nhìn chằm chằm. Em đông đá.
Cho em xin chút riêng tư.
Không có gì. Hoàn toàn bình thường.
Hủy! Hủy nhiệm vụ!
Trời hôm nay đẹp ha sếp?
Giơ tay lên cho sếp thấy.
Suýt bị quay phim lại.
Huýt sáo ngây thơ đi. Lẹ!
Vụ này vô hồ sơ em rồi.
Nhịn... nhịn... NHỊN!
Sếp biết. Chắc chắn sếp biết.
Em đứng giãn cơ thôi mà.
Sếp qua coi thằng Tí đi sếp.
`),
  pest: rows(`
Gián bay! Có 15 giây thôi đó!
Chờ nó bay qua rồi hãy xả!
Phòng gì mà lắm côn trùng vậy!
Vừa nhện vừa gián? Lẹ lên!
Biết ngay mà. Có gián.
Ai mời sở thú vô đây?
Canh lúc nó vỗ cánh chỗ khác.
Phòng này cần gọi diệt côn trùng.
Đi chỗ khác, tao đang có lịch.
Sáu chân, không chút lịch sự.
Quan sát bầu trời rồi hãy bắn.
Gián! Trong toa-lét CỦA TUI!
Lẹ, trước khi phi đội quay lại.
Nghe vo ve. Ghét vo ve.
Có con đang tới. Cảnh giác.
Ai đưa giùm chiếc dép!
Tụi nó cũng đặt phòng này hả.
Chờ kẽ hở rồi xả một hơi.
Không thích khán giả có cánh.
Chấm một sao. Lý do: gián.
Ngậm miệng lại. Tin tui đi.
`),
  pestBlock: rows(`
Á Á! GIÁN BAY!!
Ghê quá! Lấy nó ra giùm!
Không, không, không! Ngừng xả!
Gián bay là tui đóng băng luôn!
Xùy xùy! Cho người ta xong việc!
Nó ở ngay mặt! Nhịn!
Còn con đó thì không làm gì hết.
Đi đi, đồ hột nhãn biết bay!
Nó nhìn tui. Nó NHÌN tui.
Ngưng bắn! Gián trong không phận!
Đi kiếm người nào khô mà phá!
Ghê ghê ghê ghê ghê.
Tui không gan. Tui đang gồng.
Nó đậu trên người tui hả?
Đài không lưu kêu chờ.
Con này có bằng lái máy bay.
Nó đậu rồi. Chưa! Á!
Vo ve chỗ khác đi cưng!
Thà vỡ bụng chứ không nhúc nhích.
Dép đâu? DÉP ĐÂU?!
`),
  hard: rows(`
Màn này nhìn là thấy điềm.
Căng nha. Căng dữ nha.
Rồi, tới công chuyện luôn.
Khúc này là khúc dễ toang nè.
Thắt dây an toàn vô.
Ai thiết kế màn này? Ác vậy.
Hít sâu. Màn này khó.
À, lại kiểu màn ĐÓ.
Chế độ khó, cảm ơn ha.
Linh cảm không lành về vụ tè này.
Tập trung, không giỡn nữa.
Bồn này chảnh dữ.
Đồ đâu mà chắn đầy đường vậy.
Tính trước đã, đừng xả bừa.
Ống nước cấp trùm phía trước.
Ực. Coi bộ cay.
Mồ hôi tay ra rồi.
Qua màn này là thành huyền thoại.
Đời có gì dễ đâu.
Né mấy cái chướng ngại nha.
Rồi. Mặt nghiêm.
`),
  drunk: rows(`
Ợ! Ủa, sàn nó chạy kìa...
Uống có một lon... ợ... một thùng.
Từ từ... sao có hai cái bồn?
Xỉn rồi, ngắm giùm tui đi.
Phòng nó lộn mèo kìa!
Suỵt... bồn cầu đang đung đưa.
Tui đâu có say, cái sàn say.
Thương bồn cầu quá. Thương nhiều.
Tụi nó nói làm một ly thôi.
Trong hai đứa bồn, đứa nào thật?
Đi thẳng được mà. Thẳng nào?
Ợ. Ngắm bằng niềm tin.
Hơi lâng lâng. Hơi xiêu xiêu.
Nhắn người yêu cũ? Không. Ngắm.
Gạch men nhảy múa kìa.
Còn tỉnh mà. Tỉnh gần hết.
Sao bên trái qua bên kia rồi?
Nhắm một mắt, kỹ thuật cao thủ.
Ai làm nghiêng cái quán vậy?
Một hai ba, dô... đâu?
Đời mờ mờ mà đẹp.
`),
  drunkHeavy: rows(`
Xỉn quắc cần câu rồi! Ợ!
Quay như lồng máy giặt!
Ai có ba đầu kia? À, mình.
Tui thấy được âm thanh. Ợ!
Sàn ơi, đừng có tán tui nữa.
Tui đâu tè, tui tưới cây.
Kêu cái phòng ngồi yên coi!
Mất đôi chân rồi. Ai thấy không?
Chín cái bồn. Lấy cái giữa.
Tới bến. Tới bến luôn rồi.
Mặt đất nó lên chào kìa.
Ăn tô cháo cái đã, ngắm sau...
Tui là vòi nước có tâm sự.
Phía dưới là phía nào?
Ly cuối là một sai lầm.
Tui uống nhiều lần một ly.
Trần nhà nằm dưới sàn nữa rồi.
Lái tui như xe đẩy siêu thị đi.
Tui thương hết. Trừ trọng lực.
Không say không về. Về đâu?
Ợ... ợ... tõm... ợ.
`),
  dog: rows(`
Có chó canh kìa! Chờ nó đi đã.
Ngoan nha cưng... đừng cắn chỗ đó!
Vừa đếm giờ vừa có chó. Hay.
Gâu gì mà gâu, nghe rồi!
Chó canh. Trong toa-lét. Chi vậy?
Ngoan. Ngồi yên. Năn nỉ.
Chờ nó hết ca trực đã.
Nó đi tuần. Canh giờ mà làm.
Ai dắt bảo vệ bốn chân vô?
Con này làm việc nghiêm túc ghê.
Coi chừng chó dữ. Không giỡn.
Không có cục xương nào. Toang.
Lén qua mũi nó đi.
Nó ngửi được sợ. Và thứ khác.
Chó đi thì mình đi.
Canh cửa coi có chân chó không.
Có đứa đánh dấu chỗ này rồi.
Bự con. Răng cũng bự.
Khẽ thôi, đừng chọc nó.
Mình với nó chung sở thích.
`),
  dogBlock: rows(`
Nó nhìn vậy sao mà tè!
Nó nhìn thẳng vô tui! Ngại!
Sủa chỗ khác, đang bận!
Nhịn, nhịn... nó quay lại rồi!
Ngồi xuống! NGỒI!
Đừng cắn mắt cá! Chỗ nào cũng được!
Nó đang chấm kỹ thuật của mình.
Tạm ngưng chờ thanh tra lông lá.
Gầm gừ vậy ai mà tập trung.
Ngồi! Yên! Đi ra!
Nó muốn giành gốc cây này.
Nhịn. Hàm nó đang mở.
Chó ngoan... chó ghê.
Đi lượm đồ đi. Đồ gì cũng được.
Có chó là không diễn được.
Từ từ, từ từ nha anh bạn.
Lát cho cây xúc xích. Lát.
Đứng im. Chắc nó không thấy.
Thôi gâu giùm cái, cảm ơn.
Răng! Nhiều răng quá!
`),
  hurry: rows(`
Lẹ lên trời ơi, đồng hồ chạy kìa!
Còn năm giây! Tè nhanh!
Tích tắc, tích tắc, nhanh!
Nhanh, nhanh, nhanh!
Không có thời gian mà ngại!
Rặn cho ra trò coi!
Bây giờ hoặc không bao giờ!
Khẩn trương! Đồng hồ nó ác lắm!
Lẹ tay lên cưng ơi!
Hoảng đi! Nhưng phải trúng!
Vài giây cuối. Xả hết!
Đừng nghĩ nữa, xả!
Cái đồng hồ nó ăn hiếp mình!
Chạy! À không, tè!
Nhanh! Nhanh hơn nữa!
Sắp hết giờ rồi, làm gì đi!
Quán sắp đóng cửa! Lẹ lẹ!
Tới công chuyện rồi!
Đạp ga! Đừng đạp sàn!
Ngay lúc này là đẹp nhất!
`),
  lowWater: rows(`
Chạy bằng hơi rồi đó!
Bình gần cạn... cảm ơn bàng quang.
Trời ơi, sắp hết nước!
Áp lực tụt! Cần uống gấp!
Còn rỉ rỉ thôi, tầm ngắn lại rồi!
Bàng quang báo: pin yếu.
Mấy giọt cuối phải trúng nha.
Sắp cạn. Chia khẩu phần đi!
Gần hết đạn!
Cái bình nó ho rồi.
Đèn đỏ trên bảng táp-lô!
Biết vậy hồi nãy uống thêm ly.
Tới cặn luôn rồi.
Xì... xì... cứu.
Mực nước: bi kịch.
Ấm trà gần cạn rồi.
Cho xin ly nước, lẹ!
Đang xài hàng dự trữ.
Bắt đầu nhỏ giọt rồi.
Mùa khô đã tới.
Giọt nào cũng là vàng.
`),
  leak: rows(`
Ha! Rỉ vô cũng tính nha!
Chạm vành rồi vô! Hên ghê!
Nảy tào lao mà ăn! Nhận!
Văng ngược mà cứu cả bàn!
Vành, rồi VÔ! Tuyệt!
Quẹt mép mà lẻn vô được!
Hên! Quá hên!
Dội cột vào lưới!
Cứ coi như mình cố ý đi.
Cú nảy hên, mình hên.
Hôm nay cái vành theo phe mình.
Lắc lư... rồi rớt vô!
Xấu mà vô là được.
Bồn cầu nó cho mình đó.
Sát mép luôn! Ghê chưa.
Ăn may thế kỷ!
Dân chơi mép vành là đây.
Hôn cái vành một cái rồi vô.
Cục sứ hôm nay rộng lượng.
Không sạch, nhưng có tính.
`),
  mop: rows(`
Ủa rồi ai lau?
Haiz... ai dọn đây? À, mình.
Tè trật là vầy nè con.
Chà, chà, chà. Thề không tái phạm.
Sao lại là tui? Sao luôn là tui?!
Lau sàn: đoạn phim không bấm qua được.
Hậu quả có mùi chanh sả.
Có bằng đại học đó. Nhìn đi.
Lau cho có tâm vô.
Chuyện này không ai được kể.
Tui với cái sàn cần nói chuyện.
Gọi dọn dẹp. Người dọn: tui.
Lao công tệ nhất của chính mình.
Quẹt, quẹt, quê.
Người ta nói cực vậy mới nên người.
Kiếp sau ngắm trước đã.
Mồ hôi và hối hận.
Bóng loáng rồi mới được đi.
Ai dạy tui ngắm? Thôi khỏi.
Xin lỗi sàn. Thành thật xin lỗi.
`),
  tauntAim: rows(`
Bồn cầu bên kia anh ơi.
Có cần bật Google Maps không?
Ngắm hay là cầu nguyện vậy?
Bà nội tui ngắm chuẩn hơn.
Bắn đẹp. Sai phường.
Cầm điện thoại ngược hả?
Cái sàn không có trong danh sách.
Cái bồn đang thấy bị bỏ rơi.
Học từ vòi tưới cây hả?
Đang chơi game khác hả?
Bồn cầu gửi lời chào. Từ xa.
Gan. Dở, mà gan.
Hắt xì trúng thanh trượt hả?
Anh ơi, đó là bức tường.
Ngắm? Ngắm là gì?
Đang tưới cây tưởng tượng hả?
Đó đâu phải hướng, đó là tiếng kêu cứu.
Gần rồi. Gần Cà Mau.
Bồn cầu đăng tin tìm người rồi.
Trời ơi. TRỜI ƠI. Nhìn kìa.
Ngón cái đi du lịch rồi hả?
Lắc lon nước ngọt còn chuẩn hơn.
Con ruồi nó còn cười.
Mình đang sơn lại phòng hả?
Đẹp. Vô nghĩa, mà đẹp.
`),
  tauntSelf: rows(`
Vừa tè lên người tui hả? Gỡ game đi.
Tui là người bắn, không phải bia!
Giỏi. Trúng đúng thứ không phải bồn.
Hay quá, giờ tui là nhà vệ sinh.
Có một việc thôi. Đâu phải đôi giày.
Tin giao thanh trượt cho người ta mà.
Ngày đầu có ngón tay hả?
Bữa nay ai giặt đồ? Biết rồi đó.
Mặt tui đâu phải công trình phụ!
Trúng ngay lòng tự trọng.
Quân ta! QUÂN TA MÀ!
Sáng nay mới tắm. Hồi sáng thôi.
Cảm ơn. Ấm mà không cần.
Cố ý phải không? Cố ý rồi.
Góc đẹp của tui mà ướt hết!
Cho gặp ngón cái nói chuyện chút.
Trọng lực: 1. Tui: ướt.
Bắn thẳng lên thì rớt thẳng xuống.
Hợp đồng đâu có ghi vụ này.
Đây là bạo hành nơi làm việc.
Ê! Chĩa ra khỏi diễn viên chính!
Vớ của tui. Sao lại là vớ?
`),
  quake: rows(`
Ủa, cả nhà đang rung kìa!
Động đất! Ngưng bắn!
Từ từ... chờ nó hết rung!
Cái sàn nhảy cha-cha-cha!
Ai dậm chân trên lầu vậy?!
Giữ chặt ống nước vô!
Thang Richter nói: thôi khỏi.
Rung lắc dữ dội!
Động đất hay xe ben? Chờ đi.
Bàng quang trong máy xay sinh tố!
Ráng chịu, ráng chịu!
Cái bồn nó đi dạo kìa!
Lắc, lư, mà nhịn!
Coi chừng dư chấn nha.
Gạch nó còn run.
Bám chắc đợi nó yên!
Nhiễu động trong toa-lét!
Trái đất ơi, bớt quẩy!
Không phải bụng tui réo đâu.
Đất nó chuyển mình. Không lãng mạn.
`),
  lid: rows(`
Ê! Ai đậy nắp vậy?!
Nắp nó tự đóng luôn...
Đậy nắp? Thiệt hả?!
Cái nắp này có thái độ.
Rầm! Bất lịch sự.
Mở ra, biết có mày ở trỏng.
Ai giỡn với cái nắp vậy?
Hình như nghỉ bán rồi.
Bồn cầu vừa ngậm miệng với tui.
Chờ nó ngáp cái nữa.
Cốc cốc. Có ai ở nhà không?
Canh giờ! Nhìn cái nắp!
Bản lề có ma hay ghét mình?
Đừng trúng nắp. Chỗ nào cũng được.
Cạch! Đóng ngay mặt.
Cục sứ ngừng đàm phán rồi.
Lên, xuống, lên, xuống. Chốt đi.
Nó cố tình đó.
Cái nắp nó mắc cỡ rồi.
Vui lòng quay lại sau.
`),
  ghost: rows(`
Ủa... cái bồn vừa nhìn tui hả?
Có con mắt trong bồn. Thôi.
Làm ơn nói đó là tóc thôi đi...
Tui không ở đây một mình, ha?
Xin lỗi, phòng này có người rồi!
Ma hay là bóng mình trong gương?
Gió lạnh sau mông. Không ổn.
Hù cái gì mà hù.
Ma đâu cần giật nước, ha?
Có tiếng thì thầm: ngắm qua trái.
Muốn la mà đang dở tay.
Ống nước bị ám. Hay ghê.
Yên nghỉ đi, chỗ khác!
Đó đâu phải tiếng ống nước.
Hồn ma mà cũng thích coi hả.
Ma không biết mắc cỡ sao?
Không thấy. Không hề thấy.
Nó vẫy tay là tui đi về.
Ma nhìn, tè không nổi.
Cho xin chút riêng tư, bạn ma.
Cái bồn chớp mắt. CHỚP MẮT.
`),
  revive: rows(`
Từ cõi chết trở về, cầm cây lau!
Cơ hội thứ hai. Đừng phí!
Tui về rồi, thơm mùi nước lau sàn!
Hiệp hai. Sàn sạch. Đừng phá.
Hồi sinh!
Người ướt không bao giờ gục.
Khởi đầu mới, bàng quang mới.
Màn lội ngược dòng bắt đầu.
Đã lau, đã sửa, đã sung.
Rồi, hồi nãy tới đâu?
Lần này có ngắm đàng hoàng.
Ai ngờ: tui còn sống.
Sạch bong mà sung gấp đôi.
Thêm một mạng. Không áp lực.
Phần hai không ai lau nổi.
Giờ chuộc lỗi đây!
Phủi bụi. À, lau bụi.
Coi như lần đầu là chơi thử.
Tui chưa rút ra bài học gì. Đi!
Chết hụt mà quê thiệt.
`),
  drink: rows(`
À! Nạp đạn rồi.
Uống nước là vũ khí.
Ực ực, đạn đầy!
Dô!
Đã khát!
Đầy bình. Sẵn sàng. Óc ách.
Cụng ly nào!
Có vị của sự chính xác.
Tới giờ châm nước!
Bàng quang gửi lời cảm ơn.
Trăm phần trăm!
Ui, hàng ngon.
Nhặt được vật phẩm.
Uống trước, xả sau.
Khát? Tiêu diệt rồi.
Đổ đầy bình nha em ơi!
Mát tới gót chân.
Uống đủ nước vì nghệ thuật.
Ực. Thêm áp lực!
Khoa học đóng chai.
`),
  idle: rows(`
Cứ từ từ. Tui sắp vỡ thôi mà.
Alo? Còn bắt chéo chân đây nè.
Game dừng. Bàng quang thì không.
Đang suy nghĩ hả?
Thôi để tui... nhịn.
Đi ăn vặt mà không rủ hả?
Tui thấy không chơi gì hết nha.
Khi nào xong kêu tui.
Đang nhảy điệu mắc tè đây.
Lên kế hoạch hay ngủ gật?
Phút tạm dừng do cơ đùi tài trợ.
Không gấp. Giỡn đó. Gấp.
Đọc phần cài đặt cho vui hả?
Bấm tiếp đi. Tui tin mình.
Đếm hết gạch rồi. Hai lần.
Có đi thì dắt tui theo với.
Giãn ngón cái đi. Sắp có cú lớn.
Hít vô. Đừng thở ra mạnh quá.
Còn đây. Còn đầy.
Thận tui nó kêu tích tắc.
Đừng mở nước. Làm ơn đừng.
`),
}

export const speech = {
  win: rows(`
Mẹ đã có thể yên lòng.
Hình học thuần khiết!
Giật nước! Màn tiếp theo!
Tính hết rồi. Từng giọt một!
Dễ như ăn cháo!
Thẳng xuống lỗ! Bùm!
Einstein mà thấy chắc cũng gật gù!
Chỉ có nước với nước. Hoàn hảo!
Newton vừa ngả mũ quả táo!
Pythagoras cũng không canh góc đẹp vậy!
Archimedes la Eureka ở phòng bên!
NASA muốn xin công thức của tui!
Thế vận hội thêm môn này đi!
Trao giải Nobel nhà vệ sinh cho tui!
Đường cong này đáng treo bảo tàng!
Cô giáo dạy Toán tha thứ cho tui rồi!
Không hên chút nào, toàn kỹ thuật!
Vô thẳng túi sứ!
Lần một hay lần hai? Kệ, thắng rồi!
Gió nó còn bỏ cuộc!
Mượt như lụa, chuẩn như laser!
Vô! Vô rồi! Vô rồi!
Xong. Gọn. Lẹ.
Không có gì để chê!
Thắng. Thắng to, thắng ướt.
Sạch như chưa có gì xảy ra!
Ai là trùm? Người này nè.
Chuẩn cơm mẹ nấu!
Hay quá, bắt tui đi.
Gọi báo chí tới đây!
Cái bồn không có cửa thắng.
Đỉnh. Lát ký tặng sau.
Chạy một vòng ăn mừng quanh toa-lét!
Tay nghề vầy phải tăng lương.
Hàng xóm nghe tiếng cũng phục.
`),
  lose: rows(`
Gió cướp hào quang của tui!
Trời ơi! Tội cái sàn!
Ai vặn trọng lực lên vậy?!
Lỗi tại cái sàn!
Gần quá! Để tính lại!
Ờ... quê thiệt.
Khoan, cái bồn nó nhúc nhích hả?!
Newton phá đường cong của tui!
Tại trái đất quay đó!
Tay cầm bị trôi! Thề!
Lag! Chắc chắn là lag!
Cô lao công ghét tui rồi...
Con mèo nó đi ngang thanh trượt!
Lực cản không khí nói dối!
Phát đó là bắn cảnh cáo thôi.
Quên nhớ một!
Nắng chói mắt! Dù ở trong nhà!
Cái bồn có khiên vô hình!
Sao tự nhiên bồn nhỏ xíu vậy?
Giải nghệ thôi... sau một ván nữa.
Khoa học phản bội tui!
Ngắm bằng tim chứ đâu bằng não.
Rồi, coi như chưa ai thấy gì.
Toang. Toang thiệt rồi.
Hôm nay ra đường quên coi ngày.
Thua. Thua ướt át.
Cái sàn lại thắng.
Xóa khúc này khỏi lịch sử giùm.
Cây lau nhà ơi, tới giờ rồi.
Coi như khởi động đi.
Đau lòng. Ướt lòng.
Vậy đó. Xong đời.
`),
  perfect: rows(`
Không tì vết. Đóng khung đi!
Không phí một giọt. Ghê chưa.
Một phát ăn ngay. Khó tin!
Sạch vầy là phạm luật.
Hoàn hảo. Tui hơi sợ tui.
Mười điểm. Giám khảo khóc rồi.
Sạch hơn lịch sử tìm kiếm của tui.
Chính xác như mổ mắt.
Một lần là xong!
Ai quay lại khúc đó chưa?!
Đỉnh đời rồi. Giờ chỉ có xuống.
Tia laser. Chíu!
Sách giáo khoa do tui viết đó.
Không văng. Không tiếng động.
Thần thái sạch, ngắm cũng sạch.
Cho vô CV liền.
Phá đảo tốc độ!
Mượt. Mướt. Mát.
Siêu phẩm!
Không thèm nhìn. Có nhìn chút.
Tè đẳng cấp viện bảo tàng.
Cái bồn vừa nói cảm ơn.
Huyền thoại sống là đây.
Đẳng cấp. In lên ly đi.
Dứt điểm lạnh lùng!
Quá gọn. Quá sạch. Quá tui.
Bồn cầu đang vỗ tay nhè nhẹ.
Giữa tâm, không trật ly nào.
Mới tinh. Không vết dơ.
Chuẩn từng khung hình!
Gạch men cũng phải nể.
`),
  barely: rows(`
Phù! Suýt nữa vỡ bàng quang.
Vớt vát mà vẫn tính!
Căng. Quá căng.
Thắng là thắng, đừng hỏi.
Tim muốn rớt ra ngoài.
Giọt cuối cùng cứu cả bàn!
Đậu chưa? Đậu rồi!
Vừa đủ điểm, dư kịch tính.
Già đi mười tuổi rồi nè.
Hơn đúng sợi lông! Lông ướt.
Đừng nhìn cái bình. Đừng.
Có tính. Tính dở. Mà có tính.
Thắng xấu vẫn là thắng.
Nhịp tim: vô lý.
Chạy bằng hơi với niềm tin.
Hú hồn, hú hồn, hú hồn!
Qua như nộp bài phút chót.
Ban giám khảo cho qua đó.
Mồ hôi còn nhiều hơn nước tè.
Qua môn rồi, đừng xem lại bài.
`),
  nearMiss: rows(`
Gần xịt luôn! Ngửi thấy luôn. Ghê.
Thêm một tia nữa là được!
Bị cướp trắng trợn!
Gần tới đau lòng.
Thiếu vài giọt. VÀI GIỌT.
Đau. Đau có chủ đích.
Suýt thì đâu có giật nước được.
Vạch đích ngay ĐÓ mà.
Muốn khóc. Khóc bằng mắt.
Hụt đúng sợi tóc. Sợi tơ.
Gần thành huyền thoại. Giờ thành lau sàn.
Xui! Quá xui!
Thiếu chút. Chuyện đời bàng quang.
Gần vậy mà văng xa vậy.
Ai dời vạch đích rồi?
Đếm lại! Tui yêu cầu đếm lại!
Lần sau. Chắc chắn lần sau.
Đau hơn đụng ngón út cạnh bàn.
Tan nát cõi lòng trong toa-lét.
Suýt được rồi đó!
Gần đủ để cay.
`),
  streak: rows(`
Đang cháy! À, đang ướt.
Không trật nổi nữa!
Chuỗi còn sống nha!
Tay đang đỏ!
Thêm một cái. Tới luôn.
Ai cản tui đi. Mà đừng.
Thắng liên tục, thắng liền tay!
Bất bại, bất cần.
Tính cách tui là thắng.
Mấy cái bồn nghe tên tui là run.
Lập triều đại luôn.
Nữa hả?! Làm màu ghê.
Tay nóng, bàng quang vững.
Đừng có trù. ĐỪNG.
Liên hoàn! Cho xin âm thanh!
Đang phiêu. Phiêu mà ướt.
Phong độ ổn định, cưng ơi.
Hên hoài thì đâu gọi là hên.
Vô địch cả khu phố.
Xếp hàng vô đây hết đi!
Thêm ván nữa là đòi dựng tượng.
`),
  bank: rows(`
Nảy băng rồi vô. Láu!
Cú nghệ thuật! Thấy không?!
Nảy như cao thủ bi-a!
Hình học ơi, đẹp quá!
Bức tường kiến tạo cho tui.
Vòng vòng rồi về nhà!
Vua dội tường!
Gián tiếp. Thanh lịch. Ghê ghê.
Đi đường vòng mà vẫn tới.
Tưng, tưng, tõm!
Dân bi-a nhìn là biết.
Góc này đâu có thật.
Tui báo trước rồi! Chưa báo.
Ba băng? Cỡ đó.
Dội tường chuyên nghiệp.
Trọng lực nói: thôi được, cho qua.
Đem làm clip triệu view đi.
Ai còn bắn thẳng nữa?
Dội bảng! Chỉ nghe tiếng sứ!
Nảy lén một cái. Mê.
Đường vòng mới vui.
`),
  bossBeaten: rows(`
Qua mặt sếp rồi. Sếp chưa biết.
Ngay dưới mũi sếp. Nghĩa đen.
Ghi vô đánh giá quý đi sếp!
Sếp chớp mắt, sếp thua.
Tè tàng hình: hoàn thành.
Thăng chức cho em đi!
Sếp không thấy gì hết.
Lén cỡ ninja!
Trả thù mấy buổi họp thứ Hai.
Hạ sếp. Còn nguyên liêm sỉ.
Qua mặt nhân vật lớn!
Chiều nay cho mình nghỉ.
Sếp vẫn nhìn sai hướng!
Nhân viên của tháng, bí mật.
Hạ trùm! Đồ rơi đâu?
Chấm vô, tè, chấm ra.
Giám sát: vô hiệu.
Sếp lơ là, em xả ra.
Vụ này xứng đáng tăng lương.
Không nhân chứng. Không biên bản.
Xin lỗi sếp, mà không xin lỗi.
`),
}

export const visit = {
  visitBossAsk: rows(`
Rảnh chút không? Hỏi nhanh thôi.
Báo cáo đó xong chưa em?
Sao họp mà em tắt camera hoài?
Đứng đó nghe anh nói rõ không?
Lúc này tiện không? Tiện ha.
Dòng chảy, à, dự án sao rồi?
Khúc này tính tăng ca không ta?
Em thấy cái bấm giấy của anh không?
Cuối tuần rảnh không? Rảnh hết luôn?
Ai ăn hũ sữa chua thứ Ba của anh?
Em nghĩ sao về làm việc đứng?
Ly cà phê thứ ba rồi hả em?
In giùm anh cái này nha?
Mail nửa đêm của anh em đọc chưa?
Năm năm nữa em thấy mình ở đâu?
Em nhớ mật khẩu wifi của anh không?
Khách còn giận mình không em?
Trưa nay trực lễ tân giùm được không?
Mẹ em khỏe không? Còn làm bánh không?
Slide sắp xong chưa em?
Em vô ban phòng cháy với anh nha?
Em tự duyệt phép của em hả?
Quần này nhìn giống quản lý không?
Ai cứ hâm cá trên lầu vậy?
Tết này em trực được không?
Bàn em lúc nào cũng gọn vậy hả?
Hỏi thiệt: em làm bộ phận nào?
Đặt lịch nha sĩ cho anh chưa?
Em gõ phím nhanh hơn được không?
Mình còn gọi cái này là agile hả?
Cho anh mượn hai trăm tới lương nha?
Thứ Sáu sinh nhật anh, nhớ không?
Phòng họp giờ trống không em?
Máy in có nói gì với em không?
Sao phòng kế toán có vịt vậy em?
Em chơi golf không? Nên chơi nha.
Dự án không có tiền chạy được không?
Tại anh hay lại thứ Hai nữa rồi?
Em đứng đây bao lâu rồi?
Em tính bao giờ xong việc gì đó?
Tưới cây văn phòng chưa em?
`),
  visitColleagueAsk: rows(`
Nghe vụ con vẹt của chị Hoa chưa?
Thứ Năm đi nhậu không?
Lát cho mượn cục sạc nha?
Thấy cái nón của thực tập sinh chưa?
Máy pha cà phê lại chết hả?
Ký thiệp sinh nhật chưa?
Muốn nghe tui kể vụ dị ứng không?
Hộp cơm trong đó của ông hả?
Biết thợ ống nước nào giỏi không?
Có chạy bộ từ thiện không?
Tối qua coi đá banh không?
Giữ bí mật nhỏ xíu được không?
Ai đậu xe chỗ tui vậy ta?
Phòng lạnh hay tại tui vậy?
Thứ Sáu đổi ca với tui nha?
Mua vé số giùm vài tờ không?
Thấy sếp bữa nay lạ không?
Chữ "nghiêng" viết sao ta?
Ghế ông có kêu cót két không?
Ăn thử món canh hôm nay chưa?
Nhìn tui mệt không? Nói thiệt đi.
Chủ nhật cho cá nhà tui ăn nha?
Ông cung gì, hỏi chơi vậy thôi?
Nhận được clip con mèo tui gửi chưa?
Đang xài cái bấm giấy hả?
Tuần sau đi chung xe không?
Biết phim tài liệu nào về rêu không?
Mới cắt tóc hả?
Biết rái cá nắm tay nhau ngủ không?
Ai gom tiền tiệc chia tay vậy?
Coi hình du lịch của tui không?
Tui tập nói trước mặt ông nha?
Ông nghĩ thang máy có ma không?
Bánh quy có tính là bữa sáng không?
Giảm cân tới đâu rồi?
Cho tui than về bảng tính chút nha?
Vô đội đá banh mini với tui không?
Nay thứ Tư hả? Thấy giống thứ Tư.
Ông lấy gói trà cuối hả?
Câu bốn ông ra bao nhiêu?
Ổn không? Nhìn ông tập trung dữ.
Đang rảnh ha, hỏi cái được không?
`),
  visitReply: rows(`
Dạ dạ.
Đúng rồi, sai.
Tốt tốt.
Xuất sắc luôn em.
Dạ, em phẻ.
Em khỏe em.
Em có khỏe không, sếp?
Dạ dạ, đúng rồi đó.
Tốt tốt, em rất là em.
Hôm nay em sao rồi sếp?
Em phẻ lắm, dạ dạ.
Không có chi, cảm ơn em.
Em cũng nhớ em, sếp ơi.
Dạ dạ, sếp cũng là em.
Em đồng ý với em về sếp.
Xin lỗi vì sếp cảm ơn.
Dạ, để em làm sếp.
Rất vui được gặp em.
Lâu quá không gặp em.
Xuất sắc, em giống sếp quá em.
Không sao, sao của sếp.
Em bận. Sếp cũng em bận.
Đúng rồi, rất là không đúng.
Tốt tốt, em vừa nói gì?
Em khỏe, còn em?
Chúc em một ngày em.
Dạ dạ, em cũng vậy với em.
Báo cáo xong hôm qua ngày mai.
Dạ em phẻ. Phẻ phẻ phẻ.
Đừng lo, hãy là em.
Sếp nói, em quên. Xuất sắc.
Em nghĩ là sếp nghĩ vậy em.
Câu hỏi hay cho sếp, dạ dạ.
Lát em gọi lại cho em.
Em tốt, em rất tốt tốt.
Chúc mừng sinh nhật em, sếp.
Sếp đẹp trai, ý em là em.
Dạ có, dạ không, tốt tốt.
Ý hay của em, của sếp.
Dạ dạ, em hiểu là không hiểu.
Giữ sức khỏe em nha, sếp luôn.
Đúng rồi, em hâm mộ em sếp.
`),
  visitBye: rows(`
Thôi, làm tiếp đi.
Rồi nha. Chúc may mắn trong đó.
Vậy ha. Nói chuyện vui ghê.
Gặp ở chỗ bình nước nha.
Nhớ rửa tay đó.
Không gấp. Mà cũng hơi gấp.
Gặp lại trong phòng họp.
Tiếp tục đi. Làm tốt lắm.
Thôi không phiền nữa.
Đi nha. Coi chừng vũng nước.
Tạm biệt. Ngắm cao vô.
Rồi, về làm việc.
Đi trước nha. Giữ sạch giùm.
Bái bai. Chuyện này chưa từng có.
`),
  ideadAsk: rows(`
Màn mới, idead mới!
Kiếm việc cho em họ anh được không?
Nghe nói nhà em làm ở ABC Corp?
Mình đặt lịch họp về vụ tè này nha.
Lỡ bồn tiểu có bảng số liệu thì sao?
Tè theo sprint, đừng tè một mạch.
Lỡ cuộc họp có thêm cuộc họp?
Mình thu tiền xếp hàng. Thấy sao?
Bồn tiểu, nhưng không gian mở.
ABC Corp tài trợ em ngắm được không?
Cho anh mượn cuối tuần của em.
Nghỉ phép vô hạn, chỉ nghỉ ban đêm.
Biến máy sấy tay thành trò chơi đi.
Bỏ ghế, ngồi bằng động lực.
Dạy cháu anh miễn phí nha em?
App nhắc mình nhớ mở app.
Trình ý này cho sếp của ba em nha?
Đổi tên thứ Hai thành Gần Thứ Sáu.
Bàn đứng, nhưng để ngồi.
Hay mình chuyển sang bán phở?
Em viết giùm anh tự đánh giá nha?
Thẻ tích điểm đi vệ sinh.
Hỏi ABC Corp có cần anh không.
Cả công ty chung một mật khẩu!
Họp đứng mỗi ngày. Mỗi giờ. Mãi mãi.
Mình bán tiếng vang trong này.
Chó anh thực tập với em được không?
Blockchain, mà là cuốn sổ tay.
Mình thuê ngoài bữa trưa đi.
Họp trong bóng tối cho đỡ tiền điện.
ABC Corp mua viên gạch này không?
Mỗi giọt một KPI.
Trả lương em bằng sự nổi tiếng.
Sửa máy in cho dì anh được không?
Bàn dùng chung, ghế còn ấm.
Mình A/B test giấy vệ sinh.
Cho cây lau làm nhân viên của tháng.
Thứ Sáu thoải mái, nhưng mặc vest.
Rủ cậu em đầu tư vào anh nha?
Slide nói về slide. Sâu sắc.
Làm podcast, thu ngay tại đây.
Thu tiền thuê ghế của nhân viên.
Bỏ thang máy, leo cho gắn kết.
Trông giùm anh chỉ tiêu quý nha?
AI đi ăn trưa thay em.
Em anh cần thư giới thiệu. Của em.
Mình vòng lại cái vòng nha.
`),
  ideadFamily: rows(`
Anh dắt cả nhà đi tè nè!
Cả nhà chào em đi!
Ngày gia đình! Ai cũng mắc hết.
Đây là họ hàng anh. Đang nhịn.
Gắn kết đội nhóm, với nhà anh.
Nhà anh mê toa-lét công ty em lắm!
`),
  ideadReply: rows(`
Yên nghỉ nha, idead.
Idead này sinh ra dưới đất.
Dạ dạ, idead đi ngủ đi.
Tốt tốt, chết rất tốt.
Xuất sắc. Để em đào hố.
Đúng rồi, idead không đúng.
Dạ em phẻ. Idead không phẻ.
Em chia buồn idead của anh.
Idead chào tạm biệt em.
Idead hay, hay là thôi.
Dạ dạ, em quên rồi em.
Em khỏe. Idead em không khỏe.
Anh thiên tài, ý em là em.
Em khóc tốt tốt nước mắt.
Xuất sắc. Không bao giờ làm, dạ.
Hoa viếng idead, cảm ơn em.
`),
  ideadBye: rows(`
Anh sẽ quay lại với nhiều idead hơn!
Khoan nghĩ. Anh còn cái tệ hơn.
Ra bảng trắng! Giờ idead!
Đừng ăn cắp idead của anh nha.
Nhắn anh. Anh đem thêm mười hai cái.
Buổi này sinh nhiều idead ghê.
Suy nghĩ đi. Mãi mãi càng tốt.
`),
  greetBoss: rows(`
Chào buổi sáng sếp!
Chào sếp, em có khỏe không?
Dạ chào sếp, em phẻ.
Sếp! Dạ dạ, tốt tốt.
Chúc ngủ ngon buổi sáng, sếp!
Ê sếp, em khỏe em!
Sếp ơi, không có chi em.
Gặp em vui quá, sếp!
`),
  greetIdead: rows(`
Chào anh, Mr. Idead!
Chào Mr. Idead, em sao rồi?
Mr. Idead! Dạ dạ, xuất sắc.
Chào Mr. Idead. Em khỏe em!
Trưởng nhóm Mr. Idead! Tốt tốt!
Ê Mr. Idead, em phẻ!
`),
  greetColleague: rows(`
Chào, đồng nghiệp...
Ê đồng nghiệp, tui khỏe không?
Đồng nghiệp! Lâu quá không gặp tui.
Ê đồng nghiệp, tui khỏe tui.
Chào đồng nghiệp, dạ dạ.
À, đồng nghiệp tui. Tốt tốt...
Đồng nghiệp ơi, dạ, tui phẻ.
Chào đồng nghiệp, vui được gặp tui.
`),
  greetCaretaker: rows(`
Chào lao công ạ!
Lao công ơi, em khỏe không?
Chào lao công, em khỏe, dạ dạ.
Ngày tốt lao công, tốt tốt!
Lao công! Lau em sạch xuất sắc.
Dạ dạ, chào buổi sáng lao công.
`),
  greetIt: rows(`
Chào anh IT, em có khỏe không?
`),
  itSet: rows(`
Chặn AI.|Chặn Skynet.|Chặn hết.|Chặn luôn em.
Chặn Wi-Fi.|Chặn bồn cầu.|Chặn giật nước.|Chặn sếp.
Chặn email.|Chặn máy in.|Chặn thứ Hai.|Chặn họp.
Chặn Bluetooth.|Chặn cà phê.|Chặn ăn trưa.|Chặn ghế.
Chặn USB.|Chặn mèo.|Chặn ảnh chế.|Chặn niềm vui.
Chặn chị Hoa.|Chặn trả lời tất cả.|Chặn phông chữ.|Chặn nắng.
Chặn mật khẩu.|Chặn mật khẩu em.|Chặn mật khẩu mới.|Chặn mật khẩu cũ.
Chặn ticket.|Chặn hệ thống ticket.|Chặn ticket ticket.|Chặn em.
Chặn đám mây.|Chặn mây thật.|Chặn mưa.|Chặn cuối tuần.
Chặn xà bông.|Chặn máy sấy.|Chặn cửa.|Chặn đi về.
`),
  greetDevs: rows(`
Chào cả đội, em có thơm không?
Chào đội, em mùi tốt tốt không?
Cả đội! Dạ dạ, em thơm xuất sắc.
Chào đội. Mũi em khỏe không?
Chào đội, em thơm em?
Ê đội, em mùi rất phẻ!
`),
  devsAsk: rows(`
Task này khó.
Task này rất khó.
Thì... task này khó.
Task khó. Rất khó.
Ticket này khó. Khó quá.
Cái task hả? Vẫn khó.
Tụi em coi rồi. Task khó.
Task này không dễ.
Nói thiệt, task này khó.
Qua một đêm task khó thêm.
Có một task. Mà khó.
Khó. Cái task. Khó.
`),
  devsMeet: rows(`
Qua slide kế.
Mọi người thấy màn hình ảnh chưa?
Bạn đang tắt mic.
Cái này nói riêng sau nha.
Phóng to lên được không?
Để mình ghi lại.
Có vướng gì không? Ngoài ảnh?
Cuộc này có ghi hình không?
Lát mình quay lại vụ đó.
Chia sẻ lại màn hình giùm?
Xin lỗi, bạn nói đi. Bạn trước.
Hai phút nữa là họp đứng.
Máy em chạy được mà.
Cái đó có trong phạm vi không?
Ước lượng dòng này mấy điểm?
Ai ghi biên bản? Không phải mình.
`),
  devsReply: rows(`
Giải tán họp, dạ dạ.
Em cần ticket không khí sạch.
Tốt tốt, tắm cũng là task.
Em đã tắt mic cái mũi.
Sprint xuất sắc. Mời sprint đi xa.
Dạ em phẻ. Thở không nổi.
Mùi anh deploy rất mạnh.
Slide kế là xà bông.
`),
  greetFlat: rows(`
Chào trưởng nhóm, đồng nghiệp. Dạ dạ.
Chào hai sếp, em sao rồi?
Chào trưởng nhóm và tiếng vang.
Tốt tốt, nay song ca.
Trưởng nhóm! Đồng nghiệp! Vui gặp em.
Dạ dạ, ban hợp xướng tới.
`),
  flatLeader: rows(`
Em khen quá, thiên tài ơi.
Không, EM mới có tầm nhìn.
Đọc mail em anh nổi da gà.
Cà vạt gì mà can đảm vậy!
Em tỏa ra sự gắn kết đó.
Em gõ phím hay quá.
Trong họp em gật đầu đẹp ghê.
Người biết vâng dạ nhất của anh.
`),
  flatColleague: rows(`
Sếp hắt xì cũng truyền cảm hứng.
Coi slide của sếp em khóc.
Lãnh đạo quá! Cả ở bồn tiểu!
Sếp ngắm như CEO.
Sếp giỡn đúng đỉnh, sếp ơi.
Sếp chưa nói em đã đồng ý.
Sếp có mùi thăng chức.
Hay quá. Gì cũng hay. Hay.
`),
  plotAsk: rows(`
Mấy bạn dưới lầu có căng không?
Đội dưới kia áp lực không em?
Lính của mình có stress không?
Người dưới lầu: căng hay không?
Dưới đó có ai áp lực không?
`),
  plotNo: rows(`
Dạ không.
Dạ không chút nào.
Không ạ. Thư giãn lắm.
Không hề, thưa sếp.
Dạ không. Tụi nó còn cười.
`),
  plotYes: rows(`
Dạ có.
Dạ có, căng lắm.
Dạ có. Có bạn khóc hai lần.
Buồn thay, dạ có.
Dạ có. Chậu cây cũng khóc.
`),
  plotOT: rows(`
Tốt, tăng ca không lương!
Hay quá. Tặng tăng ca cho cả đội!
Tuyệt. Làm cuối tuần, khỏi trả tiền.
Xuất sắc! Thêm ba tiếng miễn phí.
Tuyệt vời. Trả lương bằng lời cảm ơn.
`),
  plotCalm: rows(`
Thôi thôi. Nói mình là gia đình.
Dỗ đi. Gia đình ai tính giờ.
Xoa dịu đi. Nói "gia đình" hai lần.
Xoa đầu tụi nó. Nhắc gia đình.
Gửi icon ôm. Mình là gia đình.
`),
  flatReply: rows(`
Em không nghe gì. Dạ dạ.
Gia đình? Em cần phiếu lương em.
Tốt tốt, nói dối rất ấm.
Tai em nay đình công.
Kế hoạch xuất sắc. Cho sếp.
Dạ em phẻ. Tăng ca thì không.
Tiếng chim, rất là mắc tiền.
Em chuyển tiếp cái này cho em.
Tai không lương, cái gì cũng không lương.
Đúng rồi. Sai, mà đúng.
`),
}
