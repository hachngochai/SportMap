import type {SessionBrief} from "@/modules/games/session-brief";
const costFormat = new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0});
export function formatCost(brief:SessionBrief|undefined){
 if(brief?.cost==="free")return "Miễn phí";
 if(brief?.cost==="shared")return "Chia chi phí thực tế";
 if(brief?.cost==="estimate"&&brief.amount&&brief.unit)return "Dự kiến "+costFormat.format(brief.amount)+(brief.unit==="person"?"/người":"/buổi");
 return "Chưa có thông tin chi phí";
}
export const formatPace=(seconds:number)=>Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
export function briefFacts(brief:SessionBrief|undefined){
 if(!brief)return [];
 const result:string[]=[];
 if(brief.duration)result.push(brief.duration+" phút");
 if(brief.distance_km)result.push(brief.distance_km+" km");
 if(brief.pace_min!==undefined&&brief.pace_max!==undefined)result.push(formatPace(brief.pace_min)+"–"+formatPace(brief.pace_max)+" phút/km"+(brief.multiple_paces?" · nhiều nhóm pace":""));
 if(brief.speed_min!==undefined&&brief.speed_max!==undefined)result.push(brief.speed_min+"–"+brief.speed_max+" km/h"+(brief.regroup?" · có điểm chờ":""));
 if(brief.dupr_min!==undefined&&brief.dupr_max!==undefined)result.push("DUPR "+brief.dupr_min+"–"+brief.dupr_max+" · tự khai, chưa xác minh");
 return result;
}
export const sessionVi={
 advancedConditions: "Quy ước và dụng cụ",
 paceCheckHeading: "So với pace của bạn",
 paceCheckLabel: "Pace bạn chạy thoải mái (phút:giây/km)",
 paceCheckHint: "Pace của nhóm do chủ kèo tự khai. Số bạn nhập chỉ dùng để so sánh trên trang này.",
 paceCheckInvalid: "Nhập theo phút:giây, trong khoảng 2:00 đến 30:00.",
 paceCheckFaster: (slowest: string) => "Buổi này nhanh hơn pace của bạn. Pace chậm nhất chủ kèo khai là " + slowest + " phút/km.",
 paceCheckSlower: (fastest: string) => "Buổi này chậm hơn pace của bạn. Pace nhanh nhất chủ kèo khai là " + fastest + " phút/km.",
 paceCheckWithin: "Pace của bạn nằm trong khoảng chủ kèo đã khai.",
 enduranceHeading: "Tìm theo sức mình",
 endurancePace: "Pace bạn muốn chạy (phút:giây/km)",
 enduranceSpeed: "Tốc độ bạn muốn đạp (km/h)",
 enduranceDistance: "Cự ly tối đa (km)",
 enduranceHint: "Chỉ hiện buổi có thông tin chủ kèo khai khớp các ô bạn điền. Buổi có nhiều nhóm pace vẫn xuất hiện nếu khoảng đã khai bao gồm pace bạn chọn.",
 enduranceApply: "Áp dụng điều kiện",
 enduranceClear: "Bỏ điều kiện",
 enduranceError: "Kiểm tra pace, tốc độ hoặc cự ly đã nhập.",
 profileOptional:"Bổ sung biệt danh và giới thiệu (tùy chọn)",privateOptional:"Ghi chú vùng riêng (tùy chọn)",firstProfile:"Bạn có thể tìm trước. Để gửi lời mời, hãy chọn môn, vùng chơi và quyền hiển thị trong hồ sơ.",completeProfile:"Thiết lập hồ sơ",radarOptional:"Rảnh chơi ngay (tùy chọn)",sportLimit:"(tối đa 5)",cost:"Chi phí dự kiến",costs:{unknown:"Chưa có thông tin",free:"Miễn phí",shared:"Chia chi phí thực tế, chưa chốt tiền",estimate:"Có số tiền dự kiến"},amount:"Số tiền dự kiến (VND)",unit:"Đơn vị",perPerson:"Mỗi người",perSession:"Cả buổi",
 costHelp:"Thông tin do chủ kèo cung cấp. SportMap không thu tiền hay xác minh thanh toán.",optional:"Bổ sung thời lượng và điều kiện buổi chơi",duration:"Thời lượng dự kiến (phút)",booking:"Tình trạng đặt sân",bookingUnknown:"Chưa có thông tin đặt sân",hostClaim:"Chủ kèo tự khai đã đặt sân",bookingHelp:"Danh mục xác minh địa điểm, không xác minh việc đặt sân.",distance:"Cự ly dự kiến (km)",paceMin:"Pace nhanh nhất (phút:giây/km)",paceMax:"Pace chậm nhất (phút:giây/km)",multiplePaces:"Có nhiều nhóm pace (host tự khai)",speedMin:"Tốc độ thấp nhất (km/h)",speedMax:"Tốc độ cao nhất (km/h)",regroup:"Có điểm chờ nhóm / regroup",duprMin:"DUPR tự khai tối thiểu",duprMax:"DUPR tự khai tối đa",ratingHelp:"Không có DUPR vẫn có thể tham gia buổi không yêu cầu rating. Giá trị nhập tay chưa được xác minh.",noRatingRequirement:"Kèo này chưa nêu điều kiện DUPR. Bạn vẫn có thể xin suất khi chưa có DUPR.",declaredRatingRequirement:"Khoảng DUPR là điều kiện do chủ kèo công bố. SportMap chưa xác minh điểm của người tham gia.",poolSafety:"Hãy chọn hồ có quy định an toàn rõ và hỏi địa điểm về giờ có cứu hộ. Thông tin địa điểm công cộng không xác nhận có người giám sát buổi này.",swimSafety:"Bạn bơi cùng không mặc nhiên là huấn luyện viên hoặc cứu hộ. Kiểm tra điều kiện giám sát của hồ trước khi tham gia.",invalid:"Kiểm tra số, khoảng giá trị và đơn vị của trường này.",intentInvalid:"Lời rủ đã thay đổi, hết hạn hoặc bạn không có quyền chốt.",briefInvalid:"Thông tin chi phí hoặc điều kiện môn chưa hợp lệ.",intentReady:"Chốt lời rủ thành buổi chơi",intentConfirm:"Bạn vẫn cần chốt địa điểm/giờ và duyệt từng người. Quan tâm không tự giữ suất.",needsRefinement:"Thông tin phù hợp theo môn đang được bổ sung; đừng coi mức tự khai là chứng nhận."
};
