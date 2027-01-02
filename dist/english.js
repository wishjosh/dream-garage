// The English game. index.html loads this file only when English is asked for, so the Korean game
// never runs any of it. The game keeps writing Korean; every text and label is put into English
// as it reaches the page, before it is painted. A plain script (no import, no export) because it
// has to be ready before the body is read.
(() => {
const HANGUL = /[가-힣ㄱ-ㅎㅏ-ㅣ]/;

// Whole texts. A key is the Korean text of one text node or label, without outer spaces.
const WORDS = {
  '첫 경기는 예선 한 바퀴로 출발 순서를 정하거나 맨 뒤에서 바로 시작해요. 두 번째 경기부터는 직전 경기의 도착 순서대로 출발해요. 승점 합계로 컵 우승자를 정해요.':'Set your starting place with one solo lap or start at the back. After that, start in the order you finished the last race. Most points wins the cup.',
  '드리프트 루키 컵':'Drift Rookie Cup', '드리프트 클럽 컵':'Drift Club Cup', '드리프트 그랑프리':'Drift Grand Prix',
  '드리프트 마스터 컵':'Drift Master Cup', '드리프트 해치 컵':'Drift Hatch Cup', '드리프트 GT 컵':'Drift GT Cup', '드리프트 하이퍼 컵':'Drift Hyper Cup',
  '코랄 플레어':'Coral Flare','제이드 펄':'Jade Pearl','오닉스 골드':'Onyx Gold','드리프트 식스':'Drift Six',
  '드리프트 루키 컵의 산호빛 도색':'Coral paint for winning the Drift Rookie Cup',
  '드리프트 그랑프리의 비취빛 도색':'Jade paint for winning the Drift Grand Prix',
  '드리프트 마스터 컵의 검정과 금빛 도색':'Black and gold paint for winning the Drift Master Cup',
  '청동빛 여섯 갈래 스포츠 휠':'Bronze six-spoke sport wheels',
  '첫 경기 예선은 선택이에요.':'Qualifying is optional.', '예선 한 바퀴':'Qualify in one lap', '예선':'Qualifying',
  '혼자 달린 기록으로 출발 순서를 정해요.':'Your solo lap sets your grid position.', '맨 뒤 출발':'Start at the back',
  '예선을 건너뛰고 바로 경주해요.':'Skip qualifying and race now.', '두 번째 경기부터는 도착 순서대로 출발해요.':'From race two, start in finishing order.',
  '대회 다시 고르기':'Choose another cup', '예선 완료':'Qualifying complete', '예선 기록':'Lap time',
  '이 순서로 첫 경기를 시작해요.':'Here is your starting grid.', '첫 경기 출발 순서':'Starting grid', '첫 경기':'First race',
  '다음부터는 도착 순서대로 출발해요.':'Next time, start in finishing order.', '본선 출발':'Start race',
  '짧게 돌고 금방 바로 서요':'Short slides, quick recovery', '코너를 힘차게 빠져나가요':'Strong corner exits',
  '방향을 재빨리 바꿔요':'Quick changes of direction', '부드럽게 미끄러져요':'Gentle, smooth slides',
  '깊고 길게 미끄러져요':'Long, deep slides', '긴 커브에서 속도를 지켜요':'Holds speed in long turns',
  '빠른 커브에서도 안정적이에요':'Steady in fast turns', '빠르고 예민하게 돌아요':'Sharp turn-in',
  '빠르게 자세를 잡고 가속해요':'Fast recovery and acceleration',
  '모래 발자국':'Sand tracks', '사막여우':'Fennec fox', '완주':'Finish', '스피드 링 완주':'Finish Speed Ring',
  '스피드 링을 완주하면 받아요.':'Finish Speed Ring to unlock.', '모래 발자국 획득! 외관에서 붙여 보세요.':'Sand tracks unlocked! Find them in Style.',
  '뒤쪽':'Rear', '뒤쪽 부품':'Rear parts', '디퓨저':'Diffuser', '리어 디퓨저':'Rear diffuser', '제동등':'Lights', '보조 브레이크등':'Extra brake lights',
  '흙길':'Dirt', '흙길 타이어':'Dirt tires', '스피드 링 모래에서 방향을 잡기 쉬워요.':'Steer more easily on the sand at Speed Ring.',
  '모래에서 더 잘 돌아요':'Turns better on sand', '모래에서 덜 돌아요':'Turns less on sand',
  '모래에서 옆으로 간 거리':'Sideways travel on sand','포장도로 접지력':'Road grip',
  '스피드 링의 평평한 모래에서 시속 60km로 시작해 1.4초 동안 같은 각도로 돌렸어요.':'On flat sand at Speed Ring, both cars start at 60 km/h and steer equally for 1.4 seconds.',
  '모래에서는 여전히 느려져요. 포장도로에서는 그립 타이어가 더 잘 돌아요.':'Sand still slows you down. Grip tires turn better on pavement.',
  '모래에서 방향을 잡을 때는 흙길 타이어가 더 좋아요.':'Dirt tires turn better on sand.',
  // Title, loading and trouble
  '꿈꾸던 차를 만들고, 도시를 달려라! 차고에서 차를 고르고 경주 상금으로 도색·휠·파츠를 꾸미는 스마트폰 레이싱.': 'Build your dream car and race the city! Pick a car in the garage and spend your prize money on paint, wheels and parts.',
  '드림 개러지: 스피드 그랑프리': 'Dream Garage: Speed Grand Prix', '드림 개러지': 'Dream Garage', '드림 개러지 경주 코스': 'Dream Garage race track',
  '메뉴 준비 중':'Opening the main menu','시작하기':'Start','메인 메뉴로':'Main menu','메인 메뉴':'Main menu','세계 서킷':'World Circuits',
  '첫 기록에 도전하세요':'Set your first time','즐겨찾기를 저장할 수 없어요':'Could not save favorites',
  '아시아':'Asia','유럽':'Europe','북미':'North America','남미':'South America','아프리카':'Africa','오세아니아':'Oceania',
  '6개 대륙 · 12개 도시':'6 continents · 12 cities','내 차고':'Garage','기록실':'Records','최근 서킷':'Last circuit','추천 서킷':'Featured circuit',
  '바로 출전':'Race now','즐겨찾기':'Favorites','최근':'Recent','☆ 도시를 즐겨찾기에 추가해 보세요':'☆ Star a city to add it here','주요 코너':'Key turns',
  '차고 준비 중': 'Opening the garage', '차고 열기': 'Open garage', '저장 기록 옮기기': 'Move saved game',
  '불러오는 중': 'Loading', '코스 불러오는 중': 'Loading track', '차고 불러오는 중': 'Loading garage', '차량 불러오는 중': 'Loading car', '기록 불러오는 중': 'Loading your save',
  '휠 불러오는 중': 'Loading wheels', '꾸밈 부품 불러오는 중': 'Loading parts', '직선 경주 불러오는 중': 'Loading drag race', '출발 준비 중': 'Getting ready', '일시정지 중': 'Pausing',
  '연결을 확인한 뒤 다시 열어 주세요.': 'Check your connection, then open the game again.',
  '불러오지 못했어요. 연결을 확인하고 다시 열어 주세요.': 'It did not load. Check your connection and open the game again.',
  '화면 연결이 잠시 끊겼어요. 다시 열면 저장한 상금은 유지돼요.': 'The picture stopped for a moment. Open the game again; your saved money is safe.',
  'Safari 또는 Chrome 최신 버전에서 다시 열어 주세요.': 'Please open the game in the latest Safari or Chrome.',
  '차량이나 코스를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 열어 주세요.': 'The car or the track did not load. Check your internet connection, then open the game again.',
  '차를 불러오지 못했어요. 다시 눌러 주세요.': 'The car did not load. Please tap again.', '차를 불러오지 못했어요': 'The car did not load',
  '이 브라우저에서 3D 차량을 불러오지 못했어요.': 'This browser could not load the 3D car.',
  '게임을 열지 못했어요': 'The game did not open', '다시 열기': 'Open again', '닫기': 'Close', '취소': 'Cancel', '알겠어요': 'Got it', '알겠어요, 출발!': 'Got it, let’s go!',

  // Tracks and places. The names match the signs beside the road.
  '센트럴파크':'Central Park', '시가지':'City streets', '시가지 · 고속형':'City streets · High speed',
  '센트럴로에서 추월하고, 화살표 앞에서 속도를 줄여요.':'Overtake on Central-ro and slow down before the arrows.',
  '긴 직선 끝에서 제동하기':'Braking at the end of a long straight', '1위 상금':'First prize',
  '달릴 코스를 골라요.':'Choose a track.',
  '연습장을 고르고 ‘혼자 연습’을 누르면 결승선을 지날 때마다 시간이 새로 시작돼요. 상금과 공식 기록은 ‘출전’으로 달릴 때만 받아요.':'Choose Solo laps at a practice track. The timer resets each time you cross the line. Select Start race to earn prizes and save an official time.',
  '기본 주행장':'Basic Circuit', '테크니컬 서킷':'Technical Circuit', '연습장':'Practice', '혼자 연습':'Solo laps',
  '직선에서 가속하고 코너 전에 감속하기':'Accelerate on straights and brake before turns',
  '좌우 코너를 부드럽게 이어 돌기':'Link left and right turns smoothly',
  '방향을 누르고 브레이크를 톡 눌러 미끄러지기':'Hold a direction and tap the brake to drift',
  '라스베이거스 완주':'Finish Las Vegas', '라스베이거스를 완주하면 받아요.':'Finish Las Vegas to unlock.',
  '세계 도시':'Cities', '기존 코스':'Original', '코스 종류':'Course group', '송도':'Songdo', '리우':'Rio',
  '송도 센트럴파크': 'Songdo Central Park',
  'G타워 앞에서 왼쪽으로 돌기': 'Turn left at G-Tower',
  '포스코타워':'POSCO Tower','컨벤시아':'Convensia','한옥마을':'Hanok Village',
  '해수로':'Canal','트라이보울':'Tri-Bowl','G타워':'G-Tower',
  '공원을 끼고 연속 코너 돌기': 'Take the linked bends beside the park',
  '싱가포르': 'Singapore',
  '마리나 베이': 'Marina Bay',
  '항만을 돌아 도심에서 감속하기': 'Brake as you return downtown from the waterfront',
  '위트레흐트': 'Utrecht',
  '네덜란드': 'Netherlands',
  '운하를 따라 좌우로 돌기': 'Weave alongside the canals',
  '인스브루크': 'Innsbruck',
  '오스트리아': 'Austria',
  '강변의 짧은 코너 이어 달리기': 'Link short bends along the river',
  '라스베이거스': 'Las Vegas',
  '미국': 'United States',
  '긴 직선에서 추월하기': 'Pass on the long straight',
  '밴쿠버': 'Vancouver',
  '캐나다': 'Canada',
  '경기장을 돌아 도심으로 오르기': 'Climb into town past the stadium',
  '리우데자네이루': 'Rio de Janeiro',
  '브라질': 'Brazil',
  '해변의 굽이에서 속도 지키기': 'Carry speed along the beach',
  '발파라이소': 'Valparaíso',
  '칠레': 'Chile',
  '언덕을 넘고 항구로 내려가기': 'Cross the hills and descend to the harbour',
  '케이프타운': 'Cape Town',
  '남아프리카공화국': 'South Africa',
  '해안의 큰 굽이에서 가속하기': 'Accelerate around the sweeping coastal bend',
  '마라케시': 'Marrakech',
  '모로코': 'Morocco',
  '공원 옆 직선 끝에서 감속하기': 'Brake at the end of the park straight',
  '시드니': 'Sydney',
  '호주': 'Australia',
  '항만을 따라 오르고 도심으로 돌아오기': 'Climb by the harbour and return through the city',
  '퀸스타운': 'Queenstown', '뉴질랜드 퀸스타운': 'Queenstown, New Zealand', '호숫가 · 고저차': 'Lakeside · Hills',
  '산등성이를 넘어 와카티푸 호숫가를 달려요.': 'Cross the ridge and race along Lake Wakatipu.', '언덕을 넘기 전 감속하기': 'Brake before the crest',
  '퀸스타운 시내': 'Downtown Queenstown', '운동장': 'Recreation Ground', '고갯마루': 'Summit', '호수 내리막': 'Lake descent',
  '호숫가': 'Lakeside', '정원 길': 'Gardens', '선착장': 'Wharf',
  '송도 서킷': 'Songdo Circuit', '인천 송도': 'Songdo, Incheon', '단판 · 긴 직선 끝에서 감속해요': 'Single race · Brake before the bend',
  '센트럴로':'Central-ro', '타워 코너':'Tower Bend', '공원 남문':'South Gate', '테크노파크로':'Techno park-ro', '호수 다리':'Lake Bridge', '인천타워대로':'Incheon tower-daero', '아트센터대로':'Art center-daero',
  '클럽 서킷': 'Club Circuit', '리듬 링크': 'Rhythm Link', '브레이크 루프': 'Brake Loop', '스피드 링': 'Speed Ring', '마리나 시티': 'Marina City', '드리프트 파크': 'Drift Park', '시티 투어': 'City Tour',
  '네덜란드 들판': 'Dutch fields', '알프스 골짜기': 'Alpine valley', '남아프리카 사막': 'South African desert', '케이프 해안': 'Cape coast', '항구 도시': 'Harbor city', '드라켄즈버그 초원': 'Drakensberg grassland',
  '오전': 'Morning', '한낮': 'Midday', '오후': 'Afternoon', '해 질 녘': 'Dusk', '비 오는 밤': 'Rainy night', '노을': 'Sunset', '낮': 'Day', '번외': 'Bonus', '한 바퀴': 'One lap',
  '비 오는 밤 항구 도시': 'Rainy night, harbor city',
  '승리':'Win','루키':'Rookie','혼자':'Solo','2인 대결':'2 players','같은 성능':'Equal','차량 성능':'Tuned','단판':'Single','2선승':'Best of 3',
  '각자 화면을 반씩 나눠 눌러요':'Tap your half of the screen','첫 승 보상 받음':'First win claimed','첫 승 보상':'First win',
  '다시 대결':'Rematch','무승부':'Tie','1P 우승':'1P wins','2P 우승':'2P wins','1P 승리':'1P wins','2P 승리':'2P wins',
  '공항 활주로': 'Airport Runway', '거리': 'Distance', '노을 · 1 km · 8단': 'Sunset · 1 km · 8 gears', '비 오는 밤 · 475 m · 6단': 'Rainy night · 475 m · 6 gears',
  '경주장': 'Race track', '입문': 'Rookie', '클럽': 'Club', '프로': 'Pro', '마스터': 'Master', '고저차': 'Hills', '속도형': 'Speed', '리듬형': 'Rhythm', '제동형': 'Braking', '드리프트형': 'Drift', '도심': 'City', '수변': 'Waterfront', '코너 연결': 'Linked corners',
  '긴 직선에서 가속하고, 언덕 위 S자 코너에 들어가기 전에 속도를 줄이세요.': 'Speed up on the long straight, then slow down before the S-bends on the hill.',
  '코너 전 감속': 'Slow before corners', '한 바퀴 경주': 'One-lap race', '여섯 코너에서 감속과 조향 연결': 'Brake and steer through six corners',
  '곡률을 따라 부드럽게': 'Smooth through the bends', '넓은 첫 코너에서 감속하세요. 여섯 코너를 지나 큰 곡선을 따라 출발선으로 돌아와요.': 'Slow down for the wide first corner. After six corners, a long bend brings you back to the start.',
  '큰 곡선에서 속도를 유지해요': 'Carry your speed through big bends', '긴 직선 뒤 큰 곡선과 넓은 S를 연결해요. 미리 감속하고 일정한 조향을 유지해 보세요.': 'A long straight leads to a big bend and a wide S. Slow down early and hold the wheel steady.',
  '중속에서 좌우를 연결해요': 'Left and right at medium speed', '중속 코너가 좌우로 이어져요. 방향을 바꾸기 전에 핸들을 잠깐 풀어 주세요.': 'Medium-speed corners run left and right. Let the wheel go for a moment before you change direction.',
  '감속하고 다시 가속해요': 'Slow down, then speed up', '짧은 직선 끝에 첫 우회전이 있어요. 코너에 들어가기 전에 감속하고 출구에서 다시 가속하세요.': 'The first right turn comes after a short straight. Slow down before it and speed up on the way out.',
  '비 내리는 밤의 항구 도시를 달려요. 교차로에서 감속하고 물가 직선에서 속도를 올리세요.': 'Race through a harbor city on a rainy night. Slow down at the crossings and speed up along the water.', '교차로 감속과 수변 직선의 대비': 'Slow crossings, fast waterfront',
  '크게 도는 코너에서 드리프트로 부스터를 채우고, 이어지는 긴 직선에서 써요.': 'Drift through the big corners to fill your booster, then use it on the long straight.', '긴 코너에서 채우고 직선에서 쓰기': 'Fill in corners, use on straights',
  '출발 직선': 'Start straight', '출발 대로': 'Start avenue', '첫 감속': 'First braking', '반대 방향 코너': 'Opposite corner', '큰 복귀 곡선': 'Long bend home', '오르막': 'Uphill', '높은 S': 'High S', '내리막 복귀': 'Downhill home',
  '큰 곡선': 'Big bend', '넓은 S': 'Wide S', '복귀 곡선': 'Bend home', '첫 좌우 연결': 'First left-right', '중속 코너': 'Medium-speed corners', '다음 전환': 'Next change', '첫 저속 구간': 'First slow part', '두 번째 저속 구간': 'Second slow part', '재가속 직선': 'Speed-up straight',
  '첫 큰 코너': 'First big corner', '긴 되돌이 코너': 'Long hairpin', '좌우 연결': 'Left-right', '긴 직선': 'Long straight', '마지막 코너': 'Last corner',
  '리퍼블릭 대로': 'Republic Avenue', '시민 지구': 'Civic District', '수변 교량': 'Marina Bridge', '마리나 산책로': 'Bayfront', '가든 링크': 'Garden Link',
  '별빛 정비소': 'STARLIGHT REPAIRS', '꿈의 차고': 'GARAGE OF DREAMS',

  // Race screen
  '순위': 'Place', '진행': 'Lap', '시간': 'Time', '주행': 'Lap', '경과 시간': 'TIME', '지도': 'Map', '일시정지': 'Pause', '중앙': 'Center',
  '전체 서킷 지도 보기 · 일시정지': 'Open the track map and pause', '전체 코스 지도 보기 · 일시정지': 'Open the track map and pause',
  '전체 코스와 차량 위치 · 민트 화살표가 내 차': 'Track and cars; the mint arrow is you', '전체 서킷과 내 차·상대 차량 위치': 'The whole track with your car and the rivals',
  '옆 차량 접근': 'Car beside you', '◀ 옆 차': '◀ Car', '옆 차 ▶': 'Car ▶', '도로로 복귀했어요': 'Back on the road', '도로 방향': 'Direction to the track', '속도와 기어, 엔진 회전': 'Speed, gear and engine revs',
  '운전 조작': 'Driving controls', '좌우 드래그 조향': 'Slide left or right to steer', '조향': 'Steer', '놓으면 중앙으로': 'Let go to center', '왼쪽으로 조향': 'Steer left', '오른쪽으로 조향': 'Steer right', '왼쪽': 'Left', '오른쪽': 'Right',
  '부스터': 'Boost', '가속·브레이크': 'Gas and brake', '브레이크': 'Brake', '가속': 'Gas', '도로로 복귀': 'Reset to the road', '복귀': 'Reset', '후진 · 누르는 동안': 'Reverse, while held', '후진': 'Reverse',
  '코너 앞 · 브레이크': 'Corner ahead · Brake', '반대 방향 · 도로 복귀': 'Wrong way · Reset to the road', '지나친 구간이 있어요 · 도로로 복귀를 눌러 이어가세요': 'You missed part of the track · Tap Reset to go on', '멈춘 뒤 후진을 다시 눌러요': 'Stop, then press Reverse again',
  '다른 차가 지나가면 다시 눌러요': 'Wait for the other car, then tap again', '방향을 누른 채 브레이크를 톡! 드리프트로 부스터를 채워요': 'Hold a direction and tap the brake! Drifting fills your booster',
  '잠깐 쉬어요': 'Take a break', '계속 달리기': 'Keep racing', '처음부터 다시': 'Start over', '차고로 돌아가기': 'Back to garage', '운전 · 소리': 'Driving · Sound', '이 서킷 설정': 'This track', '날씨': 'Weather', '드리프트 방법': 'How to drift',
  '일시정지 · 전체 코스': 'Paused · Full track', '▲ 내 차 · 진행 방향': '▲ You', '● 상대 차량': '● Rivals', '▣ 출발·결승선': '▣ Start / finish',

  // Finish and results
  '뒤이어 들어온 차': 'Cars finishing after you', '건너뛰기': 'Skip', '완주했어요!': 'You finished!', '우승했어요!': 'You won!', '멋지게 완주했어요!': 'Great finish!', '경주 순위': 'Race results', '이번 경기 순위': 'This race', '종합 순위 보기': 'Overall', '이번 경기 보기': 'This race',
  '고치기': 'Repair', '한 번 더 달리기': 'Race again', '다른 코스': 'Tracks', '차고로': 'Garage', '우승 장면 보기': 'See the winner’s show', '컵 다시 달리기': 'Race the cup again', '다음 경기': 'Next race',
  '완주 기록': 'Your time', '이번 상금': 'Prize', '경주': 'Race', '메달': 'Medals', '컵 우승': 'Cup win', '최종': 'Final', '내 차': 'My car',
  '이 코스에서 이 차의 첫 기록을 남겼어요.': 'First time set with this car on this track.', '다른 탭에서 기록이 바뀌었어요. 이 탭을 다시 열어 주세요.': 'Your save changed in another tab. Please open this tab again.', '이 브라우저에서는 기록을 저장할 수 없어요.': 'This browser cannot save your progress.',
  '저장하지 못했어요': 'It was not saved', '다 고쳤어요': 'All fixed', '컵 우승했어요!': 'You won the cup!', '시상대에 올랐어요!': 'You made the podium!', '컵을 완주했어요!': 'You finished the cup!',
  '컵 우승 장면': 'Cup winner’s show', '사진 남기기': 'Take a photo', '사진을 꾹 눌러 저장해요': 'Press and hold the photo to save it', '드림 개러지 우승 사진': 'Dream Garage winner’s photo', '사진을 만들지 못했어요.': 'The photo could not be made.', '마지막 컵까지 우승했어요!': 'You won every cup!',
  '슈퍼카가 기본 차가 되어 4,800 C를 돌려받았어요': 'The Supercar is now a free car, so you got 4,800 C back',
  '첫 번째 완주가 꿈의 시작! 경주에서 상금을 모아 봐요.': 'Your first finish starts the dream! Win prize money in races.', '저장이 제한된 브라우저예요. 이 창을 닫으면 상금과 꾸미기가 사라질 수 있어요.': 'This browser limits saving. If you close this window, your money and car looks may be lost.',

  // Garage
  '차고': 'Garage', '차 고르기': 'Choose a car', '차 보기': 'Car', '외관': 'Style', '성능': 'Tuning', '경주 설정': 'Race setup', '컵 대회': 'Cups', '기록': 'Records', '수리': 'Repair', '손 세차': 'Hand wash', '차': 'Cars', '컵': 'Cup', '차고 메뉴': 'Garage menu',
  '출전': 'Start race', '무료 세차': 'Free wash', '깨끗해요': 'Clean', '손상 없음': 'No damage', '보고 고치기': 'See and fix', '내 차 상태': 'Car condition',
  '망가진 곳을 누르면 차가 그쪽으로 돌아요': 'Tap a damaged spot to turn the car to it', '원래 빠르기로 달릴 수 있어요': 'The car runs at full speed', '망가진 곳': 'Damaged spots', '망가진 곳이 없어요': 'Nothing is damaged', '고치면 원래 빠르기로 돌아와요': 'Fix it to get full speed back',
  '세차': 'Car wash', '닦은 만큼': 'Washed', '흙 자국을 쓱 닦아요': 'Rub off the mud', '반대쪽도 닦아요': 'Wash the other side', '차 돌리기': 'Turn the car', '한 번에 씻기': 'Wash it all', '저장이 안 됐어요': 'It was not saved', '깨끗해졌어요': 'All clean',
  '뒤로 가기': 'Back', '설정': 'Settings', '다음 경주': 'Next race', '빠르기': 'Pace', '속도': 'Speed', '접지': 'Grip', '제동': 'Brakes', '작고 날쌘 차': 'Small and quick', '균형 잡힌 스포츠카': 'Balanced cars', '가장 빠른 차': 'The fastest cars',
  '타는 중': 'Driving', '이 차 타기': 'Drive this car', '구매': 'Buy', '구매 확정': 'Buy it', '색 미리 보기': 'Color preview', '좌우로 끌거나 화살표 키로 회전': 'drag or use the arrow keys to turn', '차 위를 문질러 닦기': 'rub the car to wash it', '바깥을 끌어 돌리기': 'drag outside the car to turn it',
  '장착 중': 'In use', '장착': 'Use', '선택': 'New', '미리 보는 중': 'Preview', '성능 항목': 'Tuning parts', '브레이크 고르기': 'Choose: brakes', '자세히': 'Details', '자세히 닫기': 'Close details', '장착 부품과 선택 부품의 주행 비교': 'Your part and the new part, side by side', '주행 비교를 불러오지 못했어요.': 'The comparison did not load.',
  '구매해서 장착했어요.': 'Bought. It is on your car now.', '장착했어요.': 'It is on your car now.', '구매했어요.': 'Bought.', '기록 저장 실패': 'Saving failed', '금메달 획득': 'Gold medal won', '다시 달려 메달에 도전해요': 'Race again to win a medal',
  '직선 경주': 'Drag race', '직선': 'Drag', '초록불이 켜지면 톡 눌러 출발하고, 톡톡 눌러 기어를 바꿔요': 'Tap to go when the light turns green, then tap to change gears', '톡 톡 톡': 'Tap tap tap', '상대를 처음 이기면': 'First win over each rival',
  '차 바꾸기': 'Change car', '경주 방식': 'Race type', '일반': 'Classic', '드리프트': 'Drift', '경주 코스': 'Race tracks', '상대차 난이도': 'Rival level', '대회 선택': 'Choose a cup', '이어 달리기': 'Continue', '다시 도전': 'Race again', '컵 시작': 'Start cup', '우승': 'Won', '미우승': 'Not won', '첫 우승': 'First win',
  '기록 대회': 'Record class', '기록 없음': 'No time yet', '경주 설정을 적용했어요.': 'Race setup changed.', '전체 보기': 'Whole car', '차 전체 보기': 'Show the whole car', '작게 보기': 'Zoom out', '크게 보기': 'Zoom in',
  '앞': 'Front', '뒤': 'Rear', '거울': 'mirror', '아래판': 'front lip', '뒷날개': 'rear wing', '큰 손상': 'Big damage', '작은 찌그러짐': 'Small dent', '긁힘': 'Scratched',

  // Cars and classes
  '스프린트 쿠페': 'Sprint Coupe', '하이퍼카': 'Hypercar', '그랜드 투어러': 'Grand Tourer', '스포츠 쿠페': 'Sport Coupe', '스피드스터': 'Speedster', '슈퍼카': 'Supercar', '투어링 해치': 'Touring Hatch', '머슬 해치': 'Muscle Hatch', '핫 해치': 'Hot Hatch',
  '각진 쿠페': 'Sharp coupe', '곡면': 'Curved', '해치백': 'Hatchback', '해치백 투어링': 'Hatch Racing', 'GT 레이싱': 'GT Racing', '하이퍼 레이싱': 'Hyper Racing',
  '고르게 달려요': 'Good at everything', '긴 직선에서 특히 빨라요': 'Fastest on long straights', '직선이 빨라요': 'Fast on straights', '출발이 가벼워요': 'Quick off the line', '잘 돌고 잘 멈춰요': 'Turns and stops well', '고르게 달리고 몰기 쉬워요': 'Balanced and easy to drive', '잘 멈춰요': 'Stops well', '가속이 빨라요': 'Speeds up fast', '코너에 강해요': 'Strong in corners',
  '루키 컵': 'Rookie Cup', '클럽 컵': 'Club Cup', '그랑프리': 'Grand Prix', '마스터 컵': 'Master Cup', '해치 컵': 'Hatch Cup', 'GT 컵': 'GT Cup', '하이퍼 컵': 'Hyper Cup',
  '민트': 'Mint', '주홍': 'Scarlet', '황금': 'Gold', '남빛': 'Navy', '체커': 'Checker', '자주': 'Plum', '숲': 'Forest', '하늘': 'Sky',

  // Paint, wheels and parts
  '색': 'Color', '휠': 'Wheels', '엔진': 'Engine', '타이어': 'Tires', '원래 색': 'Original color', '처음 만난 모습 그대로': 'Just as it came',
  '아쿠아 민트': 'Aqua Mint', '수변 도시를 닮은 산뜻한 민트': 'Fresh mint, like a city by the water', '선셋 오렌지': 'Sunset Orange', '노을처럼 빛나는 나만의 색': 'Your own color, glowing like a sunset', '드림 바이올렛': 'Dream Violet', '네온 야경과 어울리는 보랏빛': 'Violet for neon nights',
  '루키 레드': 'Rookie Red', '루키 컵 우승으로 받는 체리빛 도색': 'Cherry paint for winning the Rookie Cup', '트로피 골드': 'Trophy Gold', '그랑프리 우승으로 받는 금빛 도색': 'Golden paint for winning the Grand Prix', '마스터 플래티넘': 'Master Platinum', '마스터 컵 우승으로 받는 푸른 은빛 도색': 'Blue-silver paint for winning the Master Cup',
  '일렉트릭 블루': 'Electric Blue', '도시를 가르는 선명한 파랑': 'Bright blue that cuts through the city', '레몬 옐로': 'Lemon Yellow', '멀리서도 눈에 띄는 밝은 노랑': 'Bright yellow you can spot from far away', '라임 그린': 'Lime Green', '풀빛처럼 싱그러운 연두': 'Fresh green, like new grass', '핫 핑크': 'Hot Pink', '한눈에 알아보는 선명한 분홍': 'Bright pink nobody can miss', '스텔스 블랙': 'Stealth Black', '밤의 도로를 닮은 깊은 검정': 'Deep black, like a road at night',
  '원래 휠': 'Original wheels', '원래': 'Original', '차량 고유의 휠 디자인': 'The car’s own wheels', '골드 스타': 'Gold Star', '골드 링과 다섯 갈래 스포크': 'Gold ring with five spokes', '클럽 챔피언 휠': 'Club Champion wheels', '클럽 챔피언': 'Club Champion', '클럽 컵 우승으로 받는 은빛 휠': 'Silver wheels for winning the Club Cup', '네온 터빈': 'Neon Turbine', '민트 링과 열 갈래 스포크': 'Mint ring with ten spokes',
  '기본': 'Standard', '기본 엔진': 'Standard engine', '처음부터 편안하게 달리는 엔진': 'An easy engine from the start', '스프린트': 'Sprint', '스프린트 엔진': 'Sprint engine', '출발과 코너 탈출이 더 힘차게': 'Stronger starts and corner exits', 'GT 엔진': 'GT engine', '속도가 붙을수록 힘차게': 'Stronger as you go faster', '긴 직선에서 더 빨라요': 'faster on long straights',
  '기본 타이어': 'Standard tires', '도심 코스를 위한 기본 접지': 'Basic grip for city tracks', '그립': 'Grip', '그립 타이어': 'Grip tires', '코너에서 더 든든하게': 'surer in corners', '기본 브레이크': 'Standard brakes', '속도를 줄이는 기본 제동 장치': 'Basic brakes to slow you down', '스포츠': 'Sport', '스포츠 브레이크': 'Sport brakes', '코너 진입을 준비해요': 'ready for corners',
  '무늬': 'Pattern', '무늬 색': 'Pattern color', '날개': 'Wing', '번호': 'Number', '스티커': 'Stickers', '배기구': 'Exhaust', '높이': 'Height', '유리': 'Glass', '색칠': 'Paint', '붙이기': 'Decals', '부품': 'Parts', '모양': 'Shape', '외관 묶음': 'Style groups', '외관 항목': 'Style items', '휠 모양과 색': 'Wheel shape and color', '사용 중': 'In use', '사용': 'Use',
  '쌍줄': 'Twin stripes', '사선 분할': 'Slash', '상하 투톤': 'Two-tone', '측면 띠': 'Side band', '체커보드': 'Checkerboard', '단색': 'Plain', '갈매기': 'Chevron', '한쪽 세로 띠': 'Offset stripe',
  '주황': 'Orange', '흰색': 'White', '남색': 'Navy', '빨강': 'Red', '노랑': 'Yellow', '파랑': 'Blue', '보라': 'Purple', '초록': 'Green', '없음': 'None', '별': 'Star', '번개': 'Lightning', '불꽃': 'Flame', '왕관': 'Crown', '로켓': 'Rocket', '체커 깃발': 'Checkered flag', '달': 'Moon', '산': 'Mountain',
  '원래 날개': 'Original wing', '낮음': 'Low', '작은 꼬리': 'Small lip', '깊은 림': 'Deep rim', '촘촘한 살': 'Fine spokes', '원반': 'Disc', '경주 앞판': 'Race splitter', '가운데 하나': 'Single, center', '둥근 둘': 'Twin round', '사각 넷': 'Quad square', '보통': 'Normal', '낮게': 'Low', '아주 낮게': 'Very low', '검정': 'Black', '푸른빛': 'Blue tint', '금빛': 'Gold tint',
  '문': 'Door', '앞 펜더': 'Front fender', '뒤 펜더': 'Rear fender', '보닛': 'Hood', '지붕': 'Roof', '앞 범퍼': 'Front bumper', '뒤 덮개': 'Rear deck', '붙일 자리': 'Where to put it', '붙일 자리 고르기': 'Pick a spot', '크기': 'Size', '크게': 'Large', '번호 줄이기': 'Number down', '번호 늘리기': 'Number up', '차 번호': 'Car number', '번호 떼기': 'Take it off', '번호 붙이기': 'Put it on', '비우기': 'Clear', '스티커 고르기': 'Choose a sticker',

  // Part details
  '초': 's', '긴 길에서 더 빨라요': 'Faster on long roads', '긴 길 끝에서 느려요': 'Slower at the end of long roads', '출발이 빨라요': 'Faster start', '출발이 느려요': 'Slower start', '긴 직선 끝에서는 GT 엔진이 더 빨라요.': 'At the end of a long straight, the GT engine is faster.',
  '출발해서 100km/h에 닿는 시간은 스프린트가 더 짧아요.': 'The Sprint engine reaches 100 km/h sooner.', '스프린트보다 사는 데 더 많은 코인이 들어요.': 'It costs more than the Sprint engine.', '스프린트와 GT는 처음 출발할 때 더 빨라요.': 'The Sprint and GT engines start faster.',
  '코너에서 덜 밀려요': 'Slides less in corners', '코너에서 더 밀려요': 'Slides more in corners', '선을 지키는 진입 속도': 'Fastest corner speed without sliding', '코너에 너무 빠르게 들어가면 그립 타이어도 바깥으로 밀려요.': 'Go into a corner too fast and even grip tires slide wide.', '빠른 코너에서는 그립 타이어가 선을 따라가기 쉬워요.': 'In fast corners, grip tires hold the line more easily.',
  '더 짧게 서요': 'Stops shorter', '서는 데 더 멀리 가요': 'Needs more room to stop', '100km/h에서 서는 거리': 'Stopping distance from 100 km/h', '코너에서 브레이크와 핸들을 함께 세게 쓰면 타이어가 먼저 미끄러질 수 있어요.': 'If you brake and steer hard together in a corner, the tires may slide first.', '똑같은 곳에서 밟으면 스포츠 브레이크가 먼저 서요.': 'Braking from the same spot, sport brakes stop sooner.',
  '바꿀 부품을 골라요': 'Pick a part to compare', '무엇이 좋아요': 'What gets better', '어디서 좋아요': 'Where it helps', '아쉬운 점': 'The downside', '다른 부품을 고르면 서킷을 비교해요.': 'Pick another part to compare tracks.', '이 시험에서는 앞선 기록이 없어요.': 'It was not faster in this test.',

  // Drag race
  '화면 아무 곳이나 눌러요': 'Tap anywhere', '신호등': 'Start lights', '시작': 'Start', '다시': 'Again', '딱!': 'Perfect!', '좋아!': 'Good!', '빨랐어': 'Early', '늦었어': 'Late', '톡!': 'Tap!', '처음 상대': 'First rival', '다음 상대': 'Next rival',

  // Settings
  '주행 설정': 'Settings', '운전': 'Driving', '조향 방식': 'Steering', '좌우 버튼': 'Buttons', '엄지 슬라이드': 'Slide', '운전 보조': 'Driving help', '조향과 접지 회복을 도와요': 'Helps you steer and get grip back', '자동 가속': 'Auto gas', '가속 페달을 밟지 않아도 달려요': 'Drives without pressing the gas',
  '화면': 'View', '시점': 'Camera', '차 뒤': 'Behind', '차 뒤 거리': 'Distance', '자동: 차 많으면 멀리': 'Auto: farther in traffic', '가까이': 'Near', '자동': 'Auto', '속도 효과': 'Speed effect', '빠른 느낌을 키워요': 'Makes it feel faster', '끔': 'Off', '약': 'Low', '강': 'High', '차체 움직임': 'Body motion', '끄면 작은 흔들림과 카메라 반응도 꺼져요': 'Off also stops small shakes and camera moves',
  '소리': 'Sound', '주행·충돌 소리': 'Driving and crash sounds', '소리 확인': 'Sound check', '안 들릴 때 눌러 보세요': 'Tap if you hear nothing', '들어 보기': 'Play', '소리를 내고 있어요…': 'Playing a sound…', '언어': 'Language', '한국어': '한국어',
  '먼저 위의 소리를 켜 주세요.': 'Turn on the sound above first.', '이 브라우저는 소리를 못 내요.': 'This browser cannot play sound.', '휴대폰이 소리를 막았어요. 다시 눌러 주세요.': 'Your phone blocked the sound. Tap again.', '소리가 멈춰 있어요. 다시 눌러 주세요.': 'The sound has stopped. Tap again.', '소리를 냈어요. 안 들리면 음량·이어폰을 확인해 주세요.': 'Sound played. If you heard nothing, check the volume and earphones.',
  '조작 방법': 'How to play', '만든 자료': 'Credits', '시작 화면': 'Title screen', '전체화면': 'Full screen', '기록 초기화': 'Reset progress', '이 브라우저에서는 가로로 돌려서 플레이해 주세요.': 'In this browser, turn your phone sideways to play.', '함께 만든 게임': 'Credits', '자료 출처 열기': 'Open the credits',

  // Starting over
  '초기화': 'Reset', '되돌리기': 'Undo', '지울 기록이 없어요.': 'There is nothing to erase.', '실수였다면 지금 되돌릴 수 있어요.': 'If that was a mistake, you can undo it now.', '기록을 바꾸지 못했어요': 'Your progress was not changed', '게임을 새로고침한 뒤 다시 해 주세요.': 'Reload the game and try again.', '지금은 처음 상태예요': 'This is a fresh start', '처음부터 다시 할까요?': 'Start all over?',
  '산 부품, 꾸미기, 최고 기록과 컵 우승이 모두 지워져요.': 'Parts, car looks, best times and cup wins will all be erased.', '조작과 화면 설정은 그대로예요. 지금 기록은 따로 보관해 둬요. 바로 되돌리거나 나중에 ‘저장 기록 옮기기’에서 되살릴 수 있어요.': 'Your control and view settings stay. A copy of your progress is kept, so you can undo this right away or bring it back later from “Move saved game”.', '처음 상태로 바꿨어요': 'Everything is reset', '이전 기록으로 되돌렸어요': 'Your old progress is back',

  // How to drift
  '드리프트로 부스터를 채워요': 'Drift to fill your booster', '왼손': 'L hand', '오른손': 'R hand', '방향 누르고 있기': 'Hold a direction', '코너가 끝날 때까지 떼지 않아요.': 'Keep holding until the corner ends.', '브레이크를 톡!': 'Tap the brake!', '짧게 눌렀다 떼요. 길면 속도만 줄어요.': 'Press and let go. Too long only slows you.', '바로 다시 가속': 'Back on the gas', '미끄러지는 동안 부스터가 차요.': 'Your booster fills while you slide.', '곧은 길에서 부스터': 'Boost on straights', '버튼에 불꽃이 켜지면 눌러요.': 'Press when the flame lights up.',
  '속도가 시속 45 km를 넘어야 시작돼요. 방향을 떼면 끝나요.': 'Go over 45 km/h to start. Let go of the direction to stop.', '이 안내는 일시정지에서 다시 볼 수 있어요.': 'See this again from the pause menu.', 'PC: 방향키 · 브레이크 ↓ · 부스터 Shift': 'PC: arrow keys · brake ↓ · boost Shift',

  // How to play. A paragraph with bold words is several texts in a row, so each piece keeps its place.
  '두 엄지로 달려요': 'Race with two thumbs', '왼손은 조향, 오른손은 가속·브레이크.': 'Steer with your left hand, gas and brake with your right.',
  '조향 막대와 페달은 조금 벗어난 근처를 눌러도 움직여요. 가속과 브레이크 사이로 손가락을 옮길 수 있어요. 손을 떼면 조향은 가운데로 돌아오고 페달은 풀려요.': 'The steering bar and pedals also work when you press a little outside them. You can slide your finger between gas and brake. Let go and the steering goes back to the middle.',
  '차고·일시정지에서': 'In the garage or the pause menu, choose', '좌우 버튼 / 엄지 슬라이드': 'Buttons or Slide',
  '를 고를 수 있어요. 슬라이드는 누른 자리에서 좌우로 밀고, 같은 위치에서 각도를 유지해요. 손을 떼면 중앙으로 돌아와요. 조향 선택은 현재 탭에서 유지돼요. 공정하게 비교하려면 같은 운전 보조 설정으로 처음부터 다시 달려 보세요.': '. With Slide, press and push left or right; hold still to keep the angle, and let go to center it. Your choice stays for this tab. To compare them fairly, start the race over with the same driving help.',
  '가속:': 'Gas:', '누르면 달리고, 떼면 관성으로 굴러가요.': 'Press to go; let go and the car rolls on.', '브레이크:': 'Brake:', '코너 전에 속도를 줄여요. 가속과 겹치면 브레이크가 우선이에요.': 'Slow down before corners. If you press both, the brake wins.', '후진:': 'Reverse:',
  '브레이크 바로 위의 ‘R’을 누르고 있어요. 멈춘 상태에서는 천천히 뒤로 가요. 빠르게 달릴 때는 눌러도 반응하지 않아요. 아직 천천히 구르고 있으면 먼저 멈추고, 손을 뗐다가 다시 눌러야 후진해요. 후진 중에는 자동 가속도 멈춰요.': 'Hold the “R” just above the brake. When you have stopped, the car backs up slowly. It does nothing at speed. If you are still rolling, stop first, let go, then press again. Auto gas pauses while you reverse.',
  '경주 설정에서': 'In race setup, your', '대회': 'class', '를 고르면 내 차와 상대 차, 달리는 빠르기가 함께 바뀌어요. 해치백 투어링, GT 레이싱, 하이퍼 레이싱 순으로 빨라져요.': ' comes from the car you drive, and sets the rivals and the pace. Hatch Racing is the slowest, then GT Racing, then Hyper Racing.',
  '드리프트 경주': 'Drift races:',
  '를 하려면 경주 설정에서 ‘드리프트’를 골라요. 세계 도시 12곳과 연습장 3곳에서 달려요. 차마다 미끄러지는 각도와 자세를 되찾는 속도가 달라요. 방향을 누른 채 브레이크를 톡 치면 차가 옆으로 미끄러지면서 부스터가 차고, 곧은 길에서 ‘부스터’ 버튼을 누르면 잠깐 더 빨라져요. 그림 안내는 경주 설정과 일시정지의 ‘드리프트 방법’에 있어요. 컵 대회에서도 일반과 드리프트를 고를 수 있어요. 기록과 메달, 우승은 따로 남아요. PC에서는 Shift가 부스터예요.': ' choose “Drift” in race setup to race in all 12 cities and on the three practice tracks. Each car has its own slide angle and recovery speed. Hold a direction and tap the brake: the car slides and your booster fills. On a straight, press “Boost” to go faster for a moment. “How to drift” in race setup and the pause menu has pictures. Cups offer Classic and Drift too. Each has its own records, medals and titles. On a PC, Shift is boost.',
  '운전 보조·자동 가속은 차고에서 골라요. 운전 보조는 고속 조향과 미끄러짐 회복을 돕고 자동으로 코스를 돌지는 않아요. 브레이크 페달 위에 주황색 등이 켜지면 곧 코너예요. 등이 꺼질 때까지 속도를 줄여 주세요. 물에 빠지거나 코스에서 크게 벗어나면 잠시 뒤 마지막 안전 지점으로 자동 복귀해요. 짧은 깜빡임이 복귀를 알려줘요. 다른 차와 겹치면 빈자리가 생길 때 복귀해요. 화면 오른쪽 끝의 주황색 ‘복귀’는 한 번 누르면 도로로 돌아가요. 차가 벽에 막히거나 반대로 서면 ‘R’과 ‘복귀’가 밝아져요. 차고나 일시정지에서 차체 움직임을 끄고 비교할 수 있어요. 차체는 가속·제동·코너 힘에 반응하고 바퀴는 도로를 붙잡아요.': 'Choose driving help and auto gas in the garage. Driving help steadies fast steering and slides; it does not drive for you. An orange light over the brake pedal means a corner is near: slow down until it goes out. If you fall in the water or leave the track, the car soon returns to the last safe spot with a short blink. If another car is there, it waits for room. Tap the orange “Reset” at the right edge to go back to the road. “R” and “Reset” light up when you are stuck or facing the wrong way. You can turn off body motion in the garage or the pause menu.',
  'PC: 방향키/WASD · 브레이크 ↓/S/Space · 후진 X · 부스터 Shift · 시점 C · 일시정지 P · 복귀 R': 'PC: arrows/WASD · brake ↓/S/Space · reverse X · boost Shift · camera C · pause P · reset R',
  '달리며 묻은 때는 차고에서 무료로 씻고, 부딪혀 조금 느려진 차는 완주 뒤나 차고에서 고칠 수 있어요. 이번 수리비는 순위 상금의 30%를 넘지 않고, 고치지 않아도 바로 달릴 수 있어요.': 'Wash off dirt for free in the garage. A crash slows the car a little; fix it after the race or in the garage. A repair never costs more than 30% of the prize for your place, and you can race without fixing it.',
  '입문 난이도의 1~6위 상금은 400 / 280 / 200 / 120 / 80 / 40 C예요. 상대가 강할수록 상금이 커져요(클럽 1.25배 · 프로 1.5배 · 마스터 2배). 모은 상금으로 차고의 ‘외관’에서 색·휠·무늬·스티커·날개를, ‘성능’에서 엔진·타이어·브레이크를 사요. 새 차는 차고에서 차 이름을 눌러 사요. 진행은 이 브라우저에 저장돼요.': 'At Rookie level, 1st to 6th place win 400 / 280 / 200 / 120 / 80 / 40 C. Stronger rivals mean bigger prizes (Club ×1.25 · Pro ×1.5 · Master ×2). In the garage, “Style” sells colors, wheels, patterns, stickers and wings, and “Tuning” sells engines, tires and brakes. Tap the car’s name to buy a new car. Your progress is saved in this browser.',

  // Moving a saved game
  '이 기록을 파일로 보관하거나 다른 기기·브라우저의 드림 개러지로 옮길 수 있어요. 상금과 가격을 새로 정하기 전(2026년 12월 이전)에 내려받은 파일은 불러올 수 없어요.': 'Keep your progress as a file, or move it to Dream Garage on another device or browser. Files saved before December 2026, when prizes and prices changed, cannot be loaded.',
  '이 기록 내려받기': 'Save to a file', '이 주소의 상금·구매한 물건·차량별 꾸미기·최고 기록과 설정을 파일 하나에 담아요. 현재 기록의 백업으로 보관할 수도 있어요.': 'Puts your money, purchases, car looks, best times and settings into one file. It also works as a backup.', '현재 기록 파일 내려받기': 'Download my save file',
  '저장 파일 불러오기': 'Load a save file', '내려받은 파일을 골라 내용을 확인해 주세요. 파일을 고르는 것만으로 기록이 바뀌지는 않아요.': 'Choose a downloaded file and check what is in it. Choosing a file does not change anything yet.', '드림 개러지 저장 파일 선택': 'Choose a Dream Garage save file',
  '보관한 이전 기록 확인': 'See the kept backup', '가져오기나 초기화 전에 보관한 기록이 있어요. 내용을 확인하고 되돌릴 수 있습니다.': 'A backup was kept before your last load or reset. You can check it and bring it back.', '현재 기록과 불러올 기록 비교': 'Current progress and the file, side by side', '이 기록으로 바꾸기': 'Use this save', '이전 기록으로 되돌리기': 'Bring back the backup',
  '아직 없어요': 'None yet', '알 수 없음': 'Unknown', '현재 기록을 읽지 못했어요. 가져오기를 적용하면 원문을 자동 백업해 두고 파일의 기록으로 바꿉니다.': 'Your current save could not be read. If you load the file, the old data is backed up first.', '구매한 물건이 아직 없어요.': 'Nothing bought yet.', '저장 이동 화면이 없습니다.': 'The save screen is missing.',
  '현재 저장 파일을 읽지 못했어요. 원래 기록을 먼저 확인해 주세요.': 'Your current save could not be read. Please check it first.', '이 주소의 기록': 'Saved here', '이 브라우저의 저장 기록에 접근할 수 없어요.': 'This browser does not let the game reach your save.', '저장 권한을 확인한 뒤 다시 열어 주세요.': 'Allow saving in your browser, then open this again.',
  '지금 이 주소의 기록': 'Your progress now', '되돌릴 기록': 'The backup', '불러올 파일의 기록': 'The file',
  '지금 기록을 보관해 둔 이전 기록으로 바꿉니다. 두 기록을 더하거나 합치지 않아요.': 'This replaces your progress with the backup. The two are not added together.', '파일의 기록으로 현재 기록을 바꿉니다. 상금과 물건을 더하거나 합치지 않아요. 현재 기록은 적용 전에 자동 백업합니다.': 'This replaces your progress with the file. Money and items are not added together. Your current progress is backed up first.',
  '되돌릴 내용을 확인한 뒤 아래 버튼을 눌러 주세요.': 'Check the backup, then press the button below.', '파일을 확인했어요. 아직 기록을 바꾸지 않았습니다.': 'The file is fine. Nothing has changed yet.', '상금·구매한 물건·꾸미기·최고 기록을 함께 옮겨요.': 'Money, purchases, car looks and best times move together.', '불러오기를 취소했어요. 현재 기록은 그대로입니다.': 'Loading canceled. Your progress is unchanged.', '옮길 저장 파일을 선택해 주세요.': 'Choose the save file to load.', '파일 선택을 취소했어요. 현재 기록은 그대로입니다.': 'No file chosen. Your progress is unchanged.', '선택한 파일이 없어요.': 'No file chosen.',
  '파일이 너무 커요. 드림 개러지에서 내려받은 저장 파일을 골라 주세요.': 'That file is too big. Choose a save file from Dream Garage.', '파일을 확인하고 있어요…': 'Checking the file…', '파일을 읽지 못했어요. 저장 파일을 다시 골라 주세요.': 'The file could not be read. Please choose it again.', '현재 저장 기록이 손상되어 있어요. 이 상태를 새 기록으로 내보내지 않았습니다.': 'Your current save is damaged, so it was not exported.', '파일 저장을 요청했어요. 파일을 보관한 뒤 새 게임에서 불러와 주세요.': 'Your file is being saved. Keep it, then load it in Dream Garage on your other device or browser.', '파일을 만들지 못했어요. 다시 시도해 주세요.': 'The file could not be made. Please try again.', '이전 기록을 불러올 수 없어요.': 'The backup could not be loaded.',
  '기록은 저장했어요. 새로고침하면 옮긴 기록으로 열립니다.': 'Saved. Reload the page to open the moved progress.', '이미 같은 기록이에요. 상금과 물건을 중복해서 더하지 않았습니다.': 'It is the same progress, so nothing was added.', '보관해 둔 이전 기록으로 되돌렸어요. 차고에서 확인해 보세요.': 'The backup is back. Take a look in the garage.', '기록을 옮겼어요! 차고에서 상금과 꾸미기를 확인해 보세요.': 'Your progress has moved! Check your money and cars in the garage.', '기록을 바꾸지 못했어요. 현재 기록을 확인해 주세요.': 'Your progress was not changed. Please check it.', '다른 창에서 기록이 바뀌었어요. 옮길 파일을 다시 골라 내용을 확인해 주세요.': 'Your save changed in another window. Choose the file again and check it.',
  '저장 파일의 내용이 올바르지 않아요. 원래 게임에서 다시 내려받아 주세요.': 'This save file is not right. Download it again from the original game.', '이 저장 버전은 아직 불러올 수 없어요. 게임을 새로고침해 주세요.': 'This save version cannot be loaded yet. Please reload the game.', 'JSON 저장 파일을 선택해 주세요.': 'Please choose a JSON save file.', '파일을 읽을 수 없어요. 드림 개러지의 JSON 저장 파일을 골라 주세요.': 'The file could not be read. Choose a JSON save file from Dream Garage.', '저장 내용이 너무 커서 파일로 만들 수 없어요.': 'Your save is too big to put into a file.', '드림 개러지에서 내려받은 저장 파일이 아니에요.': 'This is not a Dream Garage save file.', '상금과 가격을 새로 정하기 전에 내려받은 파일이라 불러올 수 없어요.': 'This file is from before prizes and prices changed, so it cannot be loaded.', '이 저장 파일 버전은 아직 지원하지 않아요. 게임을 새로고침해 주세요.': 'This file version is not supported yet. Please reload the game.',
  '이 브라우저의 저장 기록을 읽을 수 없어요. 다른 기록으로 덮어쓰지 않았어요.': 'The save in this browser could not be read. Nothing was overwritten.', '먼저 가져올 기록의 내용을 확인해 주세요.': 'Please check the save you are loading first.', '미리보기 뒤에 현재 기록이 바뀌었어요. 파일을 다시 골라 내용을 확인해 주세요.': 'Your progress changed after the preview. Choose the file again and check it.', '현재 기록의 백업을 만들지 못해 가져오기를 중단했어요. 현재 기록은 바꾸지 않았어요.': 'A backup could not be made, so loading stopped. Your progress is unchanged.', '현재 기록이 바뀌었어요. 파일을 다시 골라 내용을 확인해 주세요.': 'Your progress changed. Choose the file again and check it.', '기록을 저장하지 못해 가져오기를 취소했어요. 원래 기록을 유지했어요.': 'It could not be saved, so loading was canceled. Your progress is unchanged.', '기록 저장을 마치지 못했어요. 가져오기 전 원문은 이 브라우저의 별도 백업에 보관했어요.': 'Saving did not finish. Your earlier data is kept in a backup in this browser.',
  '이 브라우저에는 가져오기 전 백업이 없어요.': 'There is no backup in this browser.', '백업 내용을 안전하게 읽을 수 없어 복원하지 않았어요.': 'The backup could not be read safely, so it was not restored.', '가져오기 전 원문은 보관되어 있지만 내용이 손상되어 자동 복원할 수 없어요. 백업은 지우지 않았어요.': 'The backup is there but damaged, so it cannot be restored automatically. It was not deleted.', '백업이 바뀌었어요. 복원할 내용을 다시 확인해 주세요.': 'The backup changed. Please check it again.', '복원을 저장하지 못했어요. 현재 기록을 유지했어요.': 'The backup could not be saved. Your progress is unchanged.', '복원을 마치지 못했어요. 가져오기 전 백업은 지우지 않았어요.': 'Restoring did not finish. The backup was not deleted.',
};

// The same Korean word can need another English one in another place.
const HERE = [['.car-stat', '가속', 'Power'], ['.category-strip', '브레이크', 'Brakes'], ['.demo-legend', '장착', 'Now'], ['#transfer-preview', '브레이크', 'Brakes']];

// English words are longer. These rules only make room for them.
const PAGE_STYLE = `
#language-name small { display: none; }
#drift-guide .hands i { white-space: nowrap; }
.set-name { min-width: min-content; overflow-wrap: normal; }
.set-row .segments { flex-basis: 184px; }
#new-garage-settings .set-links button { flex: 1 1 auto; min-width: min-content; padding-inline: 7px; overflow-wrap: normal; }
html body[data-controls-design] #hud #map-open:after { content: 'Map'; }`;
const GARAGE_STYLE = `
#garage-study .name-link small { margin-top: 3px; }
#garage-study .car-stat { grid-template-columns: 3.3em minmax(0, 1fr); }
#garage-study .mark-spots button { white-space: normal; line-height: 1.05; align-content: start; }
#garage-study .look .tag { letter-spacing: -.6px; }
#garage-study .look .tag:has(.icon) { gap: 1px; font-size: 9.5px; }`;

const MEDAL = {동: 'Bronze', 은: 'Silver', 금: 'Gold'};
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const count = (n, one) => n + ' ' + one + (n === '1' ? '' : 's');
const places = list => { const names = list.split('·').map(say).join(', ').toLowerCase(); return names[0].toUpperCase() + names.slice(1); };

// Texts built around a value that holds " · " or " + " itself.
const WHOLE = [
  [/^(\d+)위 출발$/,m=>'Start '+nth(m[1])],
  [/^1위 목표 (.+)$/,m=>'Pole time '+m[1]],
  [/^초기화하거나 바꾸기 전 기록\((.+)\)을 보관하고 있어요\.$/, m => 'A backup from before the change is kept (' + say(m[1]) + ').'],
  [/^(상금 .+)를 비롯해 산 부품, 꾸미기, 최고 기록과 컵 우승이 모두 지워져요\.$/, m => 'Parts, car looks, best times and cup wins will all be erased, along with this: ' + say(m[1]) + '.'],
  [/^장착 부품과 선택 부품의 주행 비교\. (.+)$/, m => 'Your part and the new part, side by side. ' + say(m[1])],
  [/^(.+) \(번호 (.+)\)$/, m => say(m[1]) + ' (code ' + m[2] + ')'],
];
// Texts built around names and numbers. The first match counts.
const RULES = [
  [/^(.+) 불러오는 중$/, m => 'Loading ' + say(m[1])],
  [/^투어 (\d+)$/, m => 'Tour ' + m[1]],
  [/^(\d+)위$/, m => nth(m[1])],
  [/^(\d+)위 (\d+)$/, m => nth(m[1]) + ' ' + m[2] + ' pts'],
  [/^(\d+)위 상금 (.+)$/, m => nth(m[1]) + ' place ' + m[2]],
  [/^최종 (\d+)위$/, m => 'Final: ' + nth(m[1])],
  [/^(\d+)점$/, m => m[1] + (m[1] === '1' ? ' pt' : ' pts')],
  [/^(\d+)번$/, m => 'No. ' + m[1]],
  [/^(\d+)대$/, m => m[1] + ' cars'],
  [/^(\d+)대 출발$/, m => m[1] + ' cars'],
  [/^(\d+)\/(\d+)경기$/, m => 'Race ' + m[1] + '/' + m[2]],
  [/^(\d+) \/ (\d+)경기$/, m => m[1] + ' / ' + m[2] + ' races'],
  [/^(\d+)\/(\d+)경기 종합 순위$/, m => 'Overall after race ' + m[1] + '/' + m[2]],
  [/^(\d+)단계 중 (\d+)$/, m => m[2] + ' out of ' + m[1]],
  [/^(\d+)번째 상대 ([\d,]+ C)( 받음)?$/, m => 'Rival ' + m[1] + ': ' + m[2] + (m[3] ? ', won' : '')],
  [/^상대 (\d+)$/, m => 'Rival ' + m[1]],
  [/^(.+) 팀$/, m => 'Team ' + say(m[1])],
  [/^([\d.]+)초$/, m => m[1] + ' s'],
  [/^([\d.]+)초 빨랐어요$/, m => m[1] + ' s ahead'],
  [/^([\d.]+)초 차이$/, m => m[1] + ' s behind'],
  [/^(딱!|좋아!) ×(\d+)( 좋아!)?$/, m => say(m[1]) + ' ×' + m[2] + (m[3] ? ' Good!' : '')],
  [/^(딱!|좋아!|빨랐어|늦었어|없음)(, (딱!|좋아!|빨랐어|늦었어|없음))+$/, m => m[0].split(', ').map(say).join(', ')],

  [/^(동|은|금)메달까지 ([\d.]+)초$/, m => m[2] + ' s to ' + MEDAL[m[1]].toLowerCase()],
  [/^(.) (동|은|금)메달 획득!$/, m => m[1] + ' ' + MEDAL[m[2]] + ' medal won!'],
  [/^(.) (동|은|금)메달 보유$/, m => m[1] + ' ' + MEDAL[m[2]] + ' medal'],
  [/^(동|은|금)메달 획득$/, m => MEDAL[m[1]] + ' medal won'],
  [/^(동|은|금)메달 미획득$/, m => MEDAL[m[1]] + ' medal not won'],
  [/^(동|은|금)메달 ([\d:.]+)$/, m => MEDAL[m[1]] + ' medal ' + m[2]],

  [/^이 차의 최고 기록보다 ([\d.]+)초 빨랐어요\.$/, m => m[1] + ' s faster than this car’s best.'],
  [/^이 차의 최고 기록까지 ([\d.]+)초 남았어요\.$/, m => m[1] + ' s off this car’s best.'],
  [/^(.+\.) 드리프트 (\d+)번$/, m => say(m[1]) + ' ' + count(m[2], 'drift')],
  [/^부스터 (\d+)번$/, m => count(m[1], 'boost')],
  [/^부스터 (\d+)개$/, m => count(m[1], 'booster')],
  [/^내 기록 (.+)$/, m => 'Your best ' + m[1]],
  [/^이전 기록 (.+)$/, m => 'Earlier best ' + m[1]],
  [/^이전 ([\d:.]+)$/, m => 'Earlier ' + m[1]],
  [/^(.+) 최고 ([\d:.]+)$/, m => say(m[1]) + ' best ' + m[2]],
  [/^(.+) 최고$/, m => say(m[1]) + ' best'],
  [/^(.+) 첫 기록에 도전해요$/, m => 'Set your first time at ' + say(m[1])],
  [/^(.+) 경주 최고 기록$/, m => say(m[1]) + ' race best times'],
  [/^지금까지 (\d+)번 완주! 우리 차를 꾸미고 다음 경주에 도전해요\.$/, m => count(m[1], 'race') + ' finished! Dress up your car and take on the next one.'],
  [/^(.+) 시점으로 전환$/, m => 'Switch to ' + (m[1] === '차 뒤' ? 'the view from behind the car' : say(m[1]).toLowerCase() + ' view')],
  [/^(.+) 시점$/, m => say(m[1]) + ' view'],

  [/^모은 상금 (.+)$/, m => 'Total ' + m[1]],
  [/^남은 수리비( .+)?$/, m => 'Repair bill' + (m[1] ?? '')],
  [/^이번 수리비 (.+)$/, m => 'This repair ' + m[1]],
  [/^모두 ([\d,]+ C)$/, m => 'All ' + m[1]],
  [/^모두 고치기 ([\d,]+ C)$/, m => 'Repair all ' + m[1]],
  [/^고치기 ([\d,]+ C)$/, m => 'Repair ' + m[1]],
  [/^(.+) 고치기 ([\d,]+ C)$/, m => 'Repair ' + say(m[1]).toLowerCase() + ', ' + m[2]],
  [/^([\d,]+ C) 부족$/, m => 'Need ' + m[1] + ' more'],
  [/^([\d,]+ C) 부족해요\.$/, m => 'You need ' + m[1] + ' more.'],
  [/^([\d,]+ C) 사용$/, m => m[1] + ' spent'],
  [/^([\d,]+ C)로 살까요\?$/, m => 'Buy it for ' + m[1] + '?'],
  [/^구매 후 잔액 (.+)$/, m => 'You will have ' + m[1] + ' left'],
  [/^잔액 (.+)$/, m => 'Money ' + m[1]],
  [/^(경주|메달|컵 우승) ([\d,]+)$/, m => ({경주: 'Race', 메달: 'Medal', '컵 우승': 'Cup win'})[m[1]] + ' ' + m[2]],
  [/^(엔진 힘|최고속도|접지|제동) (기본|\+.+)$/, m => ({'엔진 힘': 'Engine', 최고속도: 'Top speed', 접지: 'Grip', 제동: 'Brakes'})[m[1]] + ' ' + (m[2] === '기본' ? 'standard' : m[2])],
  [/^제동력 (\+.+)$/, m => 'Braking ' + m[1]],
  [/^(.+)에서 ([\d,]+ C)를 받았어요\.$/, m => 'You won ' + m[2] + ' at ' + say(m[1]) + '.'],

  [/^먼지 (\d+)%$/, m => 'Dirt ' + m[1] + '%'],
  [/^(.+) 손상$/, m => places(m[1]) + ' damage'],
  [/^(.+) 떨어짐$/, m => places(m[1]) + ' lost'],
  [/^(.+)[을를] 고쳤어요$/, m => say(m[1]) + ' fixed'],
  [/^차량 목록, (.+)$/, m => 'Car list, ' + say(m[1])],
  [/^(이전|다음) 차량$/, m => (m[1] === '이전' ? 'Previous' : 'Next') + ' car'],
  [/^(.+) 미리 보기$/, m => 'Preview ' + say(m[1])],
  [/^(.+)에서 달려요$/, m => 'Races in ' + say(m[1])],
  [/^(.+)로 나가요$/, m => 'With your ' + say(m[1])],
  [/^(.+) 구매$/, m => 'Buy ' + say(m[1])],
  [/^(.+) 선택$/, m => say(m[1]) + ' chosen'],
  [/^(.+) 고르기$/, m => 'Choose: ' + say(m[1]).toLowerCase()],
  [/^번호 (\d+)$/, m => 'Number ' + m[1]],
  [/^(왼쪽|오른쪽) (\d+)%$/, m => say(m[1]) + ' ' + m[2] + '%'],

  [/^(.+) 우승 장면 다시 보기$/, m => 'See the ' + say(m[1]) + ' winner’s show again'],
  [/^(.+) 우승 보상$/, m => say(m[1]) + ' prize'],
  [/^(.+) 첫 우승!$/, m => 'First ' + say(m[1]) + ' win!'],
  [/^(.+) 우승!$/, m => say(m[1]) + ' winner!'],
  [/^(.+) 우승$/, m => 'Win ' + say(m[1])],
  [/^우승 (.+)$/, m => 'Won: ' + say(m[1])],
  [/^진행 중 (.+)$/, m => 'In progress: ' + say(m[1])],
  [/^컵 보상 (.+)$/, m => 'Cup prizes: ' + say(m[1])],
  [/^(.+) 획득$/, m => 'You got ' + say(m[1])],
  [/^(.+) 열림$/, m => say(m[1]) + ' unlocked'],
  [/^(.+) (\d+\/\d+)$/, m => say(m[1]) + ' ' + m[2]],

  [/^([\d.]+)m 끝 속도$/, m => 'Speed after ' + m[1] + ' m'],
  [/^([\d.]+)km\/h로 돌 때 밀린 거리$/, m => 'Slide at ' + m[1] + ' km/h'],
  [/^시험 한 바퀴가 ([\d.]+)초 빨라요$/, m => m[1] + ' s faster on a test lap'],

  [/^코스 메달 (.+)개$/, m => 'Track medals ' + m[1]],
  [/^완주 ([\d,]+)회$/, m => 'Races finished: ' + m[1]],
  [/^구매한 물건 (\d+)개$/, m => 'Items bought: ' + m[1]],
  [/^선택 차량 (.+)$/, m => 'Car: ' + say(m[1])],
  [/^(운전 보조|자동 가속) (켜짐|꺼짐)$/, m => say(m[1]) + (m[2] === '켜짐' ? ' on' : ' off')],
  [/^상금 ([\d,]+ C)$/, m => 'Money ' + m[1]],
  [/^메달 (\d+)개$/, m => 'Medals ' + m[1]],
];

const known = new Map(), missing = new Set();
function put(text) {
  if (Object.hasOwn(WORDS, text)) return WORDS[text];
  for (const [pattern, write] of WHOLE) { const m = pattern.exec(text); if (m) return write(m); }
  for (const joint of [' · ', ' + ']) if (text.includes(joint)) return text.split(joint).map(say).join(joint);
  for (const [pattern, write] of RULES) { const m = pattern.exec(text); if (m) return write(m); }
  missing.add(text);
  return text;
}
// Korean in, English out; anything without Korean stays as it is. Outer spaces are kept.
function say(text) {
  if (!HANGUL.test(text)) return text;
  let english = known.get(text);
  if (english === undefined) {
    const [, before, body, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    english = before + put(body.replace(/\s+/g, ' ')) + after;
    if (known.size > 600) known.clear();
    known.set(text, english);
  }
  return english;
}
globalThis.dreamEnglish = {say, words: WORDS, rules: [...WHOLE, ...RULES], missing};
if (typeof document === 'undefined') return;

// data-grid is painted by the style sheet, under the countdown.
const LABELS = ['aria-label', 'aria-valuetext', 'title', 'alt', 'placeholder', 'content', 'data-grid'];
function label(el, name) {
  const text = el.getAttribute(name);
  if (text && HANGUL.test(text)) { const english = say(text); if (english !== text) el.setAttribute(name, english); }
}
function write(node) {
  if (HANGUL.test(node.data) && !/^(SCRIPT|STYLE)$/i.test(node.parentNode?.nodeName ?? '')) {
    const word = node.data.trim(), here = HERE.find(([place, korean]) => korean === word && node.parentNode?.closest?.(place));
    const english = here ? here[2] : say(node.data).replace(/(\d) C\b/g, '$1\u00a0C');
    if (english !== node.data) node.data = english;
  }
}
function read(root) {
  if (root.nodeType === 3) { write(root); return; }
  if (root.nodeType !== 1) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = root; node; node = walk.nextNode()) {
    if (node.nodeType === 3) { write(node); continue; }
    for (const name of LABELS) if (node.hasAttribute(name)) label(node, name);
    if (node.localName === 'a' && node.getAttribute('href')?.includes('credits.html')) node.setAttribute('href', node.getAttribute('href').replace('credits.html', 'credits-en.html'));
  }
}
// The changes made here come back once, find no Korean, and stop.
const watcher = new MutationObserver(list => {
  for (const row of list) {
    if (row.type === 'attributes') label(row.target, row.attributeName);
    else if (row.type === 'characterData') write(row.target);
    else row.addedNodes.forEach(read);
  }
});
const watch = root => watcher.observe(root, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LABELS});
const dress = (place, rules) => { const style = document.createElement('style'); style.textContent = rules; place.append(style); };
dress(document.head, PAGE_STYLE);
read(document.documentElement);
watch(document.documentElement);
// The garage lives in a shadow root of its own.
const attach = Element.prototype.attachShadow;
Element.prototype.attachShadow = function (options) { const root = attach.call(this, options); dress(root, GARAGE_STYLE); watch(root); return root; };

// Words painted into pictures: the boards beside the road and the winner's photo.
const paint = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) { return paint.call(this, say(String(text)), ...rest); };
})();
