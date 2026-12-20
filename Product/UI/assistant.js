// Local prose. No network requests or statements about what is on the user's screen.
const Assistant = (() => {
  const hellos = {
    dawn:['博士，天快亮了。','您先坐。我刚把窗帘拉开一点，灯还留着。'],
    morning:['博士，早上好。','您来得正好，帮我按住这摞纸。订书机又卡住了。'],
    noon:['博士，吃过了吗？','我给您带了午饭。路上碰到煌，她拿一只鸡腿跟我换了两块排骨。'],
    afternoon:['博士，下午好。','门上贴了张「请留言」。结果第一个人把笔也带走了。'],
    evening:['博士，晚上好。','走廊里在试新音箱。门一关，倒只剩下鼓点了。'],
    late:['博士，还没休息呀。','那就再陪您一小会儿。交班的时间得先说好。']
  };
  const spare = [
    '您抬下脚，我把椅子推过去。小心，底下那个轮子不太听话。',
    '今天也替您接了几通电话。有一通是找我的……差点让他们也写成便签。',
    '钥匙呢？蓝圈的那把。啊，在我手里。',
    '要是有人问，我就说办公室正在开会。只有两个人也算会议吧？',
    '博士，您看甲板上那几个人。刚才风一吹，他们追着同一张纸跑了半圈。',
    '灯往您那边转一点？我这里看得清。再往右，我的影子就要替您签字了。',
    '桌上多了一支笔。旧的也留着，笔尖已经磨得圆圆的了。',
    '有事就喊我。耳机我只戴了一边。',
    '这里还有一点空位。我把我的文件也搬来，可以吗？',
    '博士，第一张先别签。底下垫着我写给食堂的菜单。'
  ];
  const lean = [
    '交接单在左手边。接下来我来听频道。',
    '如果时间不够，剩下的可以留给下一班。',
    '这段时间由我代接通讯，重要的都会记下来。',
    '先定个结束时间吧。我会照这个时间准备交班。'
  ];
  const close = [
    '我的表快了两分钟，害我提前跑来接班了。既然来了，我就坐这儿等您吧。',
    '我可以坐这儿吗？别的办公室也有空位，可我还是想坐这儿。',
    '送完这摞就没我的事了。博士，里面那把椅子有人坐吗？',
    '博士，您上次说「马上就好」的时候，杯子里还有整杯热茶。这回我负责续水。',
    '我把今天最后一场会往前挪了半小时。这样就能跟您一起去吃饭了。',
    '我在门口站了好一会儿才想起来，「请勿打扰」是我自己挂的。'
  ];
  function period(t) {
    const h=new Date(t).getHours();
    return h<4?'late':h<7?'dawn':h<11?'morning':h<14?'noon':h<18?'afternoon':h<23?'evening':'late';
  }
  const checkins=[
    ["陪我坐一会儿", "好呀。借我半张桌子？我还剩两页报告，坐这儿看完。", "阿米娅搬了把椅子过来，摊开报告。桌子有点挤，她把笔筒挪到了窗台上。"],
    ["你也喝点水吧", "好。您一说我才发现，这杯水从早上就没动过。", "她一口气喝了半杯，放下时才皱了皱鼻子。「凉的。」"],
    ["等我写完这一行", "嗯，您接着写。门口那份会签单我替您收。", "有人探头问还要等多久。阿米娅回头看了眼你的笔尖。「快了，已经写到页边了。」"],
    ["去窗边看看？", "您看，得抬头了。刚上班的时候，那座山还装得进一扇窗呢。", "罗德岛正沿山脚行驶。你们凑到窗边，得仰起头才能看见山顶。"],
    ["辛苦你了", "您再说一遍，好吗？今天开了三场会，头一回有人叫我，没让我站起来发言。", "阿米娅把脸埋进胳膊里，趴在你桌上歇了一会儿。"],
    ["别等我，先去休息吧", "那我先回宿舍了。门我替您带上，记得走的时候关灯。", "阿米娅走到门口，又退回来拿走了椅背上的外套。「这回真的走啦。」"],
    ["给我留一颗糖", "就等您来挑了。薄荷的，还是牛奶的？", "阿米娅摊开手，两颗糖被她攥得有点热。"],
    ["一起安静五分钟", "嗯。五分钟以后它会振两下。咱们谁都不许偷看时间。", "她把终端调成振动，靠着椅背闭上眼。"]
  ];
  const lightNotes=[
    '这杯是我的。您那杯没泡这么久，颜色浅一点。',
    '刚才走廊有人在找笔。我假装没听见，您最顺手的那支在我这里。',
    '窗台上的花今天开了两朵。靠窗的那朵得凑近一点才看得见。',
    '有人带了一袋橘子过来。剥好的这只放您左手边，另一只归我。',
    '我试过了。窗子只开到这一格，风就吹不到您桌上的纸。',
    '走廊那一头的灯修好了。今天交班，您可以走近一点的那条路。',
    '您这边看的山像条船。我这边看像两个人，要不要换个位置？',
    '我把文件分了两摞。薄的那一摞是今天还要看的，另一摞我带走。',
    '刚才那个空白消息是我发的。文件夹压到发送键了。',
    '我去接一下电话。嘘，他们还以为我在楼下排队呢。',
    '原来把两张凳子靠在一起，刚好能搁下这么多书。等我先坐下再放吧。',
    '桌角那颗小螺丝一直在晃。刚才趁您没用桌子，我把它拧好了。'
  ];
  const endNotes=[
    '先站起来伸伸手，好吗？我收完这张纸就来。',
    '走吧，博士。我刚好也要去那个方向。',
    '灯我来关。这回换您先出门，我从后面跟上。',
    '您的笔我放回原处了。下次我们就从这里接着写。',
    '日期写错了，差点让您明天再值一遍今天的班。',
    '博士，这里留给我。答应过要休息的那几分钟，可别也算进工作里。',
    '今天不用等电梯了。我刚刚按过，门开的时候应该正好。',
    '签完了吗？那把笔借我一下。轮到我签了。'
  ];
  const wrap=(a,i)=>a[(i%a.length+a.length)%a.length];
  const names=['简短','自然','亲近'];
  return {
    names,lightNotes,checkins,endNotes,period,
    greet(prefs,n,t) {
      const [title,line]=hellos[period(t)];
      const note=prefs.tone===0?wrap(lean,n):prefs.tone===2?wrap(close,n):n%3===0?line:wrap(spare,n);
      return {title,note};
    },
    onDuty(a,tone,state) {
      if(a.paused) return a.reason==='sleep'?'您不在的时候我把表停住了。准备好了再继续。':'这几分钟我替您守着。什么时候回来都可以。';
      if(tone>0&&a.latest&&a.elapsed-a.latest.at<45)return a.latest.words;
      if(tone>0&&a.datePlan&&a.elapsed-a.promiseAt<65)return Life.response(a,1);
      if(tone>0&&a.datePlan&&a.elapsed-a.promiseAt>150&&a.elapsed<a.goal-120&&Math.floor(a.elapsed/300)%4===1)return Life.update(a);
      if(a.chatOpening){
        const recall=Conversation.greeting(state,a);
        if(recall)return recall;
      }
      if(tone>0&&a.opening&&a.elapsed<105)return a.opening;
      if(tone>0&&Life.screen(a)&&a.elapsed%480<80)return '刚才那几件小事我接过去了。等您想听了，我挑好玩的讲。';
      if(tone>0&&a.familiar&&a.elapsed<45)return a.familiar;
      if(a.elapsed>=a.goal-120) return '交接簿已经摊开了。您先把手里这一小段写完。';
      if(a.hush>a.elapsed) return '请勿打扰的牌子已经挂好了。有人来，我替您记下。';
      if(a.elapsed<45) return tone===0?'通讯已转接，按原计划交班。':tone===2?'我把文件搬到您旁边了。借我半张桌子，行吗？':'那我就在旁边。有人敲门，我先去问问。';
      if(tone>0&&a.elapsed>50&&a.elapsed<a.goal*.34)return CabinNews.cues[a.scenario][0];
      if(tone>0&&a.returned&&a.elapsed<a.goal*.94)return CabinNews.cues[a.scenario][1];
      return tone===0?wrap(lean,a.id+Math.floor(a.elapsed/900)):wrap(lightNotes,(a.id-1)*3+Math.floor(a.elapsed/720));
    },
    end(a,tone) {
      if(a.early) return '您先走吧。剩下的工作我已经交给下一班了。';
      if(tone===0) return '交接完成。辛苦了，博士。';
      if(DeskNotes.handoff(a))return DeskNotes.handoff(a);
      if(tone===2 && a.id%2===1) return '好不容易赶上跟您一起下班。博士，走吧？';
      return wrap(endNotes,a.id-1);
    }
  };
})();

// Overheard details belong to the journal. They never consume a notification.
const CabinNews = (()=>{
  const snippets=[
    ['温室','水壶底下多了一只托盘。守夜的人说，终于可以分清是水壶漏了，还是蕨叶上挂的露水。','有人把托盘挪到另一只水壶下面，只留下了一个圆圆的水印。'],
    ['收发室','包装纸的结系得太牢，收件人借走了一把剪刀。','剪刀还回来时，剪柄上系着一个更漂亮的结。'],
    ['训练场','最后两个练习用的标靶被摆成了球门。','交回来的两支红笔都没水了。据说是记比分用的。'],
    ['公共厨房','有人用面粉在操作台上画了三条线，问谁能把面团抛到最高的那一条。','天花板上的那一团，等面包烤好时自己掉了下来。'],
    ['放映室','借出去的放映机还回来了，镜头盖上贴了一枚纸星星。','片尾字幕结束以后，全厅还坐着三个人。他们在等那颗星星。'],
    ['甲板','甲板边上晾着一排刚洗好的手套。五根手指都朝着同一个方向。','风换了个方向，手套们一起向码头挥了挥手。'],
    ['图书室','今天的还书箱里有一本没写名字的笔记。每隔两页就夹一片叶子。','失主来领笔记了。她说那几片叶子才是要还的，书上次就还过了。'],
    ['器材室','有人在借用单上写了六把椅子，最后带走了五把。','第六把留给器材室值班员。她这才想起自己站了很久。'],
    ['观测台','观测员在频道里借一把伞。有人问，晴天借来做什么。','他传回一张投影。伞底下那块阴影里有一轮小小的太阳。'],
    ['一号车库','维修台下面传来几声敲击。有人说第三下听起来像在催人开饭。','第三下是扳手掉了。来帮忙找扳手的人倒是把饭也送到了。'],
    ['食堂','窗口多了张纸条。「想吃什么，把碗放在哪一列。」','最后一列里盛的是汤。碗叠得太高，后面的人已经看不见菜单了。'],
    ['广播间','播音员要求重读一遍今天的失物招领。上一遍她没忍住笑。','招领的物品是一份写满了失物的招领单。物主刚刚在电台门口认领了它。'],
    ['工坊','一架小小的纸飞机从工坊门口飞了出来。三个学员紧跟着拿卷尺追过去。','最远的那架飞进了值班室。卷尺不够长，最后一段用您的桌子量。'],
    ['走廊尽头','擦玻璃的人在窗外敲了敲。窗内有人递过去一张纸巾。','玻璃上的指印还是没擦掉。两个人终于想起来，指印在里面。'],
    ['办公室门口','门缝里推进来一张纸，正面问「忙吗」。阿米娅在背面画了一个很重的勾。','来人没走远，轻轻把第二张纸塞了进来。这次画的是一杯茶。'],
    ['茶水间','沸水壶的灯灭了。柜子里却少了一只素白杯子。','杯子在窗台上找到了。里面有一枝不知从哪里折来的小花。']
  ];
  const team=[
    ['古米 × 阿米娅','古米只端来一碗汤。「博士也还没吃吗？」阿米娅点点头，把汤往博士那边推了推。「那我们分着喝吧。」','古米跑了一趟厨房，端着第二碗汤回来。「谁说只剩一碗啦？我一次只能端这么多呀。」'],
    ['能天使 × 德克萨斯','能天使想给车系条彩带，免得又认错车。「后视镜行吗？」「挡视线。」德克萨斯把钥匙丢给她。「系这儿。」','收车时，能天使一眼就认出了那把钥匙。「这回肯定没拿错！」德克萨斯指了指她身后。「嗯，车在另一边。」'],
    ['赫默 × 伊芙利特','伊芙利特捏着钥匙进来，说换了房间以后怎么也打不开门。赫默叫她先敲三下。','门里响起了四声。伊芙利特一下就听出来，那是昨天练了一晚的节奏。'],
    ['柏喙 × 能天使','柏喙想用包裹上没淋湿的那一段丝带。能天使从随身包里又拿出三卷。','新手套的腕口多了一段小提环。戴着另一只手套时也能把它拉紧。'],
    ['可露希尔 × 塞雷娅','塞雷娅推着空架走了一遍新通道。可露希尔一边退着走，一边在门框上做记号。','最窄的那一段墙面上画了两条线。上面一条写「担架」，下面一条写「人的手」。'],
    ['陈 × 星熊','星熊说那条街应该有第三个名字。陈停下手里的笔，让她讲讲看。','星熊笑了。「小时候别人问路，街坊只说拐过去就到。我一直以为那条街叫拐过去。」陈放下笔。「这条你自己去写。」'],
    ['逻各斯 × 迷迭香','迷迭香想给一句很长的咒文分行。逻各斯给她拿来一盒彩色的笔。','他们在需要停顿的地方贴上小圆点。迷迭香特意给您留了一张没用完的。'],
    ['迷迭香 × 夜刀','夜刀从另一端传回来一张照片。迷迭香把它和自己的照片靠在一起。','照片边上的两只手终于碰在了一起。她请您替她把照片按这个顺序夹好。']
  ];
  function plan(a,s) {
    const known=stories[a.scenario],entries=[];
    const count=a.goal<2100?1:a.goal<5400?2:3;
    const base=(a.id*7+2*a.task+5)%snippets.length;
    const title=known.place;
    for(let i=0;i<count;i++){
      let [place,one,two]=snippets[(base+i*3)%snippets.length];
      if(place===title)[place,one,two]=snippets[(base+i*3+1)%snippets.length];
      const start=(i+.29)/count,stop=(i+.88)/count;
      if(a.goal<900){entries.push({at:Math.floor(a.goal*.63),title:place,text:one+' '+two,kind:'ambient'});break}
      entries.push({at:Math.floor(a.goal*start),title:place,text:one,kind:'ambient'});
      entries.push({at:Math.floor(a.goal*stop),title:place,text:two,kind:'ambient'});
    }
    if(a.buddy>0)entries.push({at:Math.floor(a.goal*.54),kind:'buddy',title:'当班搭档 · '+crew[a.buddy].name,text:''});
    const duo=team[a.task];
    if(s.total>=5400&&s.prefs.duo!==false&&a.goal>=900&&((s.turns[a.task]||0)%3===0||!s.pairSeen?.[a.task])){
      const names=duo[0].split(' × ');
      if(names.every(n=>!s.muted.includes(crew.findIndex(c=>c.name===n)))){
        entries.push({at:Math.floor(a.goal*.48),title:duo[0],text:duo[1],kind:'duo'});
        entries.push({at:Math.floor(a.goal*.75),title:duo[0],text:duo[2],kind:'duo'});
      }
    }
    return entries.sort((x,y)=>x.at-y.at);
  }
  const cues=[["司机特意打来电话，说他那份可以最后做。还有一句，千万别放葱。","我去车库数过了，六只空饭盒，一个都没剩。"],["书箱上写着「图书室」。博士，我去问问山里有没有人能出来接一趟。","两边都收到货了。图书室问，下趟能不能把借书卡也捎过去。"],["我站在观察室门口听了一会儿，连鼓手数拍子都听得见。","我去病房看过了。孩子们睡得很熟，明天再告诉他们演出的事吧。"],["我把尺寸表晾在窗边了。最下面有行小字，您看，写的是今晚的场次。","演出赶上了！谢幕那张照片里，我一眼就认出了那双手套。"],["我到楼梯那头看过了。人能过，推车得绕到另一头。","货梯又能用了。维修班的人刚把最后一块围挡搬走。"],["我把两个街名都抄下来了。您听，老人说到第二个名字的时候连气都没换。","地址核准了。老人又捎来一句话，让咱们到了先去他家喝茶。"],["博士，您等一下再坐。我先把您椅子底下的轮子锁住。","那句咒文我也学会了。放心，我打算站着念。"],["我看过排班表了。那条走廊今晚确实只排了一个人。","原来隔着两扇窗也能看见人。博士，晚点我去对面，您试试能不能认出我。"],["我试过把其中一只翻过来戴。能戴上，可缝线扎手，还是得找原来的。","值夜的两个人都出发了。这次我让他们当面把手套戴上了。"],["接应站说，北边能掉头。我先让大家在路口等一等。","刚才最后报到的那位司机嗓子都哑了。我去给他倒杯水。"],["我走过一趟了。可我的步子跟他不一样，还是让他自己来数吧。","他看见海了，还问我明天能不能把望远镜也带过去。"],["门卫那儿挤了好多人。博士，伞上的绳子我先解开了。","我去看过伞架了。靠门那把最低，小朋友也够得着。"],["您听，窗户关严了也有声音。我把刚才那段录下来了。","风口不响了。可我一走过那条走廊，还是会跟着哼。"],["这封电报我先压在桌上了。等收报室把那一处空白核对清楚，咱们再签。","收报室来过电话了，一个字也没少。您可以签了。"],["他说想再看一遍。我让后面排队的人先去旁边坐，免得他着急。","刚才他来还印章了，临走还问我能不能多拿几份空表回去练。"],["我把表对好了。博士，五分钟一到，我就去取记录本。","原来是在等流星。早知道我也该抬头看看，光顾着看表了。"],["厨房问我认不认得哪瓶是咱们的。博士，我记得咱们借出去的是酱油呀。","醋都领走了。我顺便把咱们那瓶酱油也要了回来。"],["我问过了，琴手愿意等下一班，就是不放心把琴交给别人。","琴和人都到了。琴手托我告诉您，下回演出给咱们留两个靠窗的座。"],["我在旁边看了一会儿。他们俩连该谁走下一步都还没商量好。","两个人已经在新诊室门口坐下了。他们问，明天能不能借我的棋钟。"],["我拆了第二箱，也是背面朝上。先别急着重印，这些空白页还能用。","讲义发完了。我替您留了一本，最上面那张是今天的课表。"],["博士，先别从病房那头走。我帮护士扶着门，等工程师来接手。","刚才我也端着茶试了一遍。门开得刚刚好，您那杯也没洒。"],["我找了两只空信封，把前两封先装好了。第三封该放的位置我也留着。","第三封找到了。这次我在目录上记了页码，下次就不用从头翻了。"],["我请他先别拆。博士，您有空的话，听听他原来想把木架摆在哪儿吧。","他刚把木架的照片送过来，问明天能不能再给他一块木料。"],["我借来一副耳机。博士，您听左边，我听右边，咱们分头找那句话。","这回报时准了。原来的录音我也替夜班留了一份。"]];
  return {plan,cues};
})();

// These exchanges only use the doctor's explicit choices. No desktop activity is observed.
const DeskNotes=(()=>{
  // A second visit can remember a first. The quiet follow-up is only ever filed in the log.
  const lines=[
    ["您往左挪一点，好吗？上回咱们挨得太近，您一写字，我的笔就跟着抖。","她试着写了两个字，才把椅子往桌前拉了拉。","阿米娅翻完手里的报告，把椅子往后一靠。你也翻了一页，她又凑了过来。","我那两页早看完了。后来嘛……在看您写字。","博士，今天还坐一起吗？笔筒这回放我这边吧。"],
    ["您看，第二杯了。这回可没等您催。","她把杯子举到灯下，杯底还沉着几片茶叶。","阿米娅拿着空杯子出了门。过了两秒，又伸进一只手，指了指你的杯子。","杯子给我吧。我正好也要去洗。","上次您提醒我喝水，我才发现，您自己那杯也没怎么动。"],
    ["我知道，最后一行。那会签单先压在这儿？","她用镇纸压住单子，给你的胳膊留出位置。","阿米娅撕下三条窄窄的便签，贴在会签单边上。每条正对着一处空白。","会签单我带走了。还有没签的，明早再拿来找您。","这回送来的会签单只有一页。我数过了，只用签一次。"],
    ["好呀，不过得换扇窗。上次那座山已经在船尾了。","她领你绕过半条走廊。山尖刚好露在窗框的一角。","玻璃上起了雾。阿米娅用袖口擦出一小块，看看你的个头，踮起脚又往上擦了擦。","回去走右边吧。那边一路都是窗。","今天我借到望远镜了。上次山顶那几个白点，咱们去看看到底是什么吧？"],
    ["今天还好。两场会合成一场，空出一个钟头。您猜我拿来干什么了？","阿米娅把椅子转向窗户。「就这么晒了会儿太阳。」","椅子又转了半圈。她趴在椅背上，小声说，「博士，您今天也辛苦了。」","今天咱俩都别接电话了。我去叫下一班过来。","上次您说辛苦了，我才发现，原来有人看得出我累了。"],
    ["嗯。那这几页……好啦，我放下。明天再看。","她把已经装进包里的文件取出来，平平整整地放回桌角。","终端亮了一下。「到宿舍了。博士，晚安。」","您下班别绕来找我啦。我已经回宿舍了。","上次听您的，回去倒头就睡。醒来才发现，头绳都没解。"],
    ["薄荷的还是牛奶的？这次我带了整整一包。","她把袋口撑开，等你挑。自己却已经把一颗牛奶糖攥在手里。","阿米娅把留给你的糖放进笔筒。过了一会儿，她又拿出来，塞进了你外套的口袋。","糖在您口袋里。洗衣服以前一定要记得拿出来呀。","上回您跟我要糖，我才想起来问，您更喜欢哪一种？"],
    ["那我也闭一会儿眼。要是闹铃响了我还没醒，您就拉一下我的袖子。","她把终端搁在两人中间，特地把袖口往你这边拽了拽。","终端振了两下。阿米娅没睁眼，先小声问了一句，「再坐一分钟，行吗？」","刚才那五分钟，我好像还做了个梦。","今天也一起歇会儿吗？我把闹铃往远处放了，上回振得手心都麻了。"]
  ];
  function exchange(s,a,i){
    const k=String(i),visits=s.rituals||{};
    const n=visits[k]||0;
    const first=Assistant.checkins[i],later=lines[i];
    const second=n%2===1;
    const entry={id:i,at:a.elapsed,words:second?later[0]:first[1],action:second?later[1]:first[2]};
    if(i===7&&a.goal-a.elapsed<300){
      entry.words='剩下这几分钟就一起安静地坐着吧。最后一张纸，我来收。';
      entry.action='阿米娅看了眼交班时间，把已经设好的五分钟闹铃取消了。';
    }
    s.rituals={...visits,[k]:n+1};
    a.latest=entry;
    const due=a.elapsed+(i===7?300:90);
    a.bulletins=(a.bulletins||[]).filter(x=>x.kind!=='afternote');
    if(due<a.goal-10){
      a.bulletins.push({at:due,kind:'afternote',title:'阿米娅 · 办公室',text:later[2]});
      a.bulletins.sort((x,y)=>x.at-y.at);
    }
    return entry;
  }
  function latest(a) {
    const item=a?.latest;if(!item)return null;
    const after=a.timeline.find(x=>x.kind==='afternote'&&x.at>item.at);
    return [Assistant.checkins[item.id][0],item.words,after?.text||item.action];
  }
  function handoff(a){
    const i=a?.latest?.id;
    if(i==null || i===7&&a.elapsed-a.latest.at<300)return '';
    return lines[i]?.[3]||'';
  }
  function lastTime(s){
    const prev=s.history[0];
    if(!prev||prev.elapsed<60||prev.early||!prev.latest||s.prefs.tone===0)return '';
    return lines[prev.latest.id]?.[4]||'';
  }
  return {exchange,latest,handoff,lastTime};
})();

// Two taps on the blue charm form a tiny exchange without marking mail as read.
// The radio only receives these short lines, never the user's work or notebook.
const CharmNotes=(()=>{
  const care=[
    ['我坐在这儿呢。','椅子可以再靠近一点吗？'],
    ['您那杯也还热吗？','我的杯子挨着您的呢。'],
    ['这一行写得顺利吗？','没关系，我在下一行等您。'],
    ['窗外有一小片晴天。','我给您留了半扇窗。'],
    ['那句辛苦了……','嗯，我想再听一次。'],
    ['就要去休息啦。','只回来跟您道一声晚安。'],
    ['糖放进左边口袋了。','右边那颗是我的。'],
    ['还没到五分钟呢。','嗯，再歇一会儿。']
  ];
  const work=[
    ['刚才去了一趟食堂。','给您留了靠里的位子。'],
    ['回程的车快到了。','我把接车的伞也带来了。'],
    ['安静一点，博士。','隔壁的病房刚熄灯。'],
    ['有件东西没写收件人。','我认得，是您的笔。'],
    ['听见那一声了吗？','是我在管道另一头敲的。'],
    ['夹在纸里的花瓣……','那是我的临时书签。'],
    ['他们练习了两次敲门。','第一次，我替您应了。'],
    ['走廊上只剩两盏灯。','您一盏，我一盏。']
  ];
  const hello={
    dawn:['天快亮了，博士。','这扇窗看日出正好。'],
    morning:['早呀，博士。','今天第一声也留给我了。'],
    noon:['叫我一起吃饭吗？','那我去拿自己的饭盒。'],
    afternoon:['我听见了，博士。','刚好泡了两杯茶。'],
    evening:['您也来听晚风吗？','我把窗再开一点。'],
    late:['还亮着呢，博士。','我说的是我这边的灯。']
  };
  function phrase(s,now){
    const p=s.prefs,a=s.active;
    if(p.privacy||p.compact)return null;
    if(a?.paused)return ['计时已经停了。','慢慢来，博士。'];
    if(s.rest)return ['现在是休息时间。','再坐一会儿吧。'];
    if(s.report)return p.tone===2?['我已经收好东西了。','等您说一起走。']:['交接单在我手上。','门口见，博士。'];
    if(p.tone===0)return a?['收到，博士。','通讯由我代接。']:['在，博士。','随时可以开始。'];
    if(!a)return p.tone===2?['在的。只敲一下就好。','第二下，我会当成想我了。']:hello[Assistant.period(now)];
    if(a.latest&&a.elapsed-a.latest.at<300)return care[a.latest.id]||work[a.task];
    if(a.goal-a.elapsed<=120)return ['还有一小会儿。','这回我们准点下班吧。'];
    if(a.hush>a.elapsed)return ['门已经带上了。','敲两下我也听得见。'];
    if(a.elapsed<90)return p.tone===2?['我才刚坐下呢。','嗯，找我不用有事。']:['我在呢，博士。','敲两下就当是暗号吧。'];
    return work[a.task];
  }
  return {phrase};
})();

// The counter is driven by credited work, never by desktop activity. The contact
// pictures are still address-book artwork. The note and the assistant are the two office controls.
const Office=(()=>{
 const people=['能天使','德克萨斯','古米','可露希尔','赫默','陈','银灰','白面鸮','迷迭香'];
 const visits=[
  ['快递单上画了个苹果','她把派切成了两份','能天使趴在门框上问，能不能签收一个苹果派。阿米娅把签字笔递给她，另一只手已经摆好了两只盘子。'],
  ['车队提前回来了','车库钥匙已经挂好','德克萨斯把钥匙交给阿米娅。「三号车得加油，明早先别派。」阿米娅翻开派车单。「那我把第一趟换成二号车。」'],
  ['这是你们的夜宵吗？','给博士也留了一份','古米隔着门比了个二。阿米娅也伸出两根手指，又指指您的桌子。过了一会儿，两个有盖的小碗一起送了进来。'],
  ['借用一下桌边的插口','旧终端又能打印了','可露希尔从桌下探出头，手里捏着一张小票。阿米娅低头一看，修理费那行写着一杯热茶。'],
  ['医务室的排班表到了','两个人换好了晚班','赫默拿红笔圈出两处重叠的班次。「我值夜诊，能请你替我接前半夜的电话吗？」阿米娅在接线员那栏签了名。'],
  ['来取昨天那份报告','回程路线已确认','陈来取一份装订好的报告。阿米娅拉住纸袋一角，又往里塞了一张写着沿途休息站的便签。'],
  ['约好再对一次清单','贸易站收到了回执','银灰带来两张相差一箱的货单。阿米娅打开抽屉，比了比箱号，那一箱是上周提前寄来的样品。'],
  ['白面鸮来校对时钟','值班钟快了两秒','「值班室的钟快了两秒。」白面鸮说。阿米娅把指针往回拨了两格。整点时，两台钟同时响了。「校时完毕。现在可以一起下班了。」'],
  ['找到一只没写名的杯子','杯底补了一朵小花','迷迭香问，怎样才能记住哪只杯子是自己的。阿米娅拿起笔，在杯底画了同窗边那盆花一样的花瓣。'],
  ['请帮我按住这个角！','彩带系到钥匙上了','能天使拎来一卷橘色彩带。阿米娅按住一头，等那串常被拿错的车钥匙终于有了自己的颜色。'],
  ['接驳车还有两个空位','明早绕道接新人','「明早的车还空两个座。」德克萨斯说。阿米娅把两封报到信递给她。「正好有两位新人要来。方便去车站接他们吗？」「顺路。七点半。」'],
  ['古米来借一张白纸','明天的菜单画好了','古米用几笔画出一锅冒着泡的汤，阿米娅替她写上名字。两人商量好，明天要给晚来的也留一碗。'],
  ['带来了新做的门铃','门铃改成了小夜灯','可露希尔问，新门铃想要什么声音。阿米娅朝埋头工作的博士看了一眼。最后门框上只多了一点蓝光。'],
  ['赫默来送两本书','书签夹在同一页','赫默拿来了两本装订相同的手册。阿米娅把那条长长的书签剪成两半，一本放在您的桌上。'],
  ['借几分钟看一下地图','标记了两条小路','陈把雨天难走的两段路圈起来。阿米娅拿了支蓝笔。「那下雨的时候，改走车站后面这条，行吗？」陈点头，在岔口补了个箭头。'],
  ['想在窗边谈一笔订单','交货期定在雪停后','银灰用指节压住一张订单。阿米娅把天气预报推了过去。空了一周的交货日期终于落了笔。'],
  ['请确认广播音量','走廊里只响了一次','白面鸮站到门外报数，阿米娅在桌旁一次次调低旋钮。最后门内听不见，走廊听得清。'],
  ['送来今天的甲板速写','新画夹进了手记','迷迭香画了两把椅子，问少了什么。阿米娅用蓝笔在中间添了张小桌，上面是两只茶杯。']
 ];
 const work=[
 ['核对留餐名单','给晚班车留条子','整理食堂回执'],
 ['在地图上描路线','核对返航人数','把车钥匙归位'],
 ['誊写轮班表','给观察室送便签','装订交接记录'],
 ['清点收货单','按箱号贴标签','给贸易站回执'],
 ['标记检修区','登记备用零件','签回检修单'],
 ['对照原稿听录音','给疑问处夹书签','收好校样'],
 ['批注学员手册','给新人的信封口','收回练习簿'],
 ['核对换岗名单','标记亮灯的舱室','誊写巡查记录']
 ];
 const otherAnswers=[
 '能天使拎起那串钥匙。「博士，认准橘色！以后谁再拿错，谁请吃派！」','德克萨斯点了下头。「七点半，车站。我去接。」','古米把笔塞到你手里。「博士也来画一道菜，明天古米就照着做！」','可露希尔按亮门铃。「怎么样？这回你忙的时候只看灯就行。」','赫默翻开手册。「书签先别抽。这页的表格，明天交班要用。」','陈拿笔点了点岔路口。「下雨就从这儿拐。别跟着前车走。」','银灰把订单转向你。「盟友，若雪再下三天，这一笔得劳你替我改了。」','「博士，听得见吗？」白面鸮探进头来。「听得见就还得再调低一点。」','迷迭香把画递给你。「这杯是你的。我把杯子上的花也画上了。」'
 ];
 const answers=[
 '能天使举起叉子。「签收完毕！博士，边上那圈脆的给你，苹果多的归我。」','德克萨斯指了指钥匙架。「明早坐二号车。三号车我去加油。」','古米掀开碗盖。「博士，先往底下翻翻。看，煎蛋还热着呢！」','可露希尔弹了弹小票。「博士，修理费现结啊。红茶就行，记得加奶。」','赫默合上排班表。「前半夜的电话由阿米娅接。急事直接到诊室找我。」','陈把那张便签收进胸前的口袋。「知道了。到第一个休息站，我会停车。」','银灰把货单叠在一起。「少的这一箱竟比我先到。盟友，样品可还满意？」','白面鸮抬手向你挥了两次。「先前快了两秒，补给博士。」','迷迭香把杯子倒过来给你看。「我认得这朵花。窗台上还有一朵。」'
 ];
 function offset(a,k){return Life.offset(a,k)}
 function arrange(s,a,prev,now){
   const t=a.elapsed;a.office??=[];
   let changed=false;
   for(let k=a.office.length,at=offset(a,k);at<=t&&at+60<a.goal;at=offset(a,++k)){
    if(at<=prev||a.office.some(v=>v.at===at))continue;
    const seed=([2,1,4,6,3,7,8,5][a.task]+(a.id-1)*5+k*7)%18;
    let i=seed;
    for(let j=0;j<9;j++){
      const who=crew.findIndex(x=>x.name===people[i%9]);
      if(!s.muted.includes(who)&&s.queue!==who&&s.letters[0]?.who!==who)break;
      i=(i+1)%18;
    }
    const scene=Life.cast(s,a,at,now-(t-at)*1000,k,i,people,visits[i]);
    if(scene){a.office.push({at,i,scene});changed=true}
   }
   for(const e of a.office){
    if(e.filed||e.at+48>t)continue;
    if(e.scene)Life.file(s,a,e);
    else {
     e.filed=true;
     const name=people[e.i%9];
     if(!s.muted.includes(crew.findIndex(x=>x.name===name)))a.timeline.push({at:e.at+48,title:name+' → 阿米娅',kind:'counter',text:visits[e.i][2]});
    }
    changed=true;
   }
   return changed;
 }
 function picture(s,now){
  const a=s.active,p=s.prefs;
  if(!p.loft||p.compact||p.privacy)return null;
  const time=Math.floor(a?.elapsed||0);
  const base={time,motion:p.motion,work:!!a,still:!!a?.paused||!!s.rest?.paused,quiet:!p.mode||a?.hush>time,night:p.scene===2||!p.scene&&(new Date(now).getHours()>=18||new Date(now).getHours()<7),person:-1,action:'assistant'};
  const show=(title,note,more={})=>({...base,title,note,...more});
  if(!a){
    if(s.rest)return show('休息中','在宿舍翻小提琴谱');
    if(s.report)return show('阿米娅 · 交班','整理这一班的记录');
    return show('阿米娅 · 助理席',base.night?'在灯下核对订单':'在整理今天的日程');
  }
  if(a.paused)return show('暂歇','桌上的文件夹好了');
  const m=s.letters[0],n=crew[m?.who]?.name;
  const showMail=!base.quiet&&p.peeks&&m&&m.shift===a.id&&!m.custom?.review&&!s.muted.includes(m.who)&&m.notified&&!m.branch&&time-m.at<63;
  if(showMail)return show(n==='阿米娅'?'阿米娅找你':n+' → 博士',p.peeks===2?'给你留了一封信':m.custom?.side?'现场有新消息':'有空时，听我说两句',{person:portraitOrder.indexOf(n),action:'mail',mail:m.id,visit:'doctor'});
  const v=a.office?.at(-1);
  if(v&&time-v.at<48&&!base.quiet&&p.peeks){
    if(v.scene){
      const c=v.scene,[name,second]=c.pair.map(i=>crew[i].name);
      if(c.pair.some(i=>s.muted.includes(i)))return show('阿米娅 · 助理席','正在整理纸条');
      if(Life.screen(a)&&!v.greeted)return show('阿米娅 · 代收中','有事先跟我说就好',{action:'log'});
      return show(name+' → '+second,p.peeks===2?'收到一条舰内消息':time-v.at<25?c.title:c.next,{person:portraitOrder.indexOf(name),visit:'chief',action:'visit',body:c.body+(v.extra?'\n'+v.extra:''),choice:c.choice,answer:c.answer||(v.i>=9?otherAnswers:answers)[v.i%9],greeted:!!v.greeted,shift:a.id,name,at:v.at});
    }
    const name=people[v.i%9],idx=crew.findIndex(c=>c.name===name);
    if(!s.muted.includes(idx))return show(name+' → 阿米娅',p.peeks===2?'助理正在接待':visits[v.i][time-v.at<25?0:1],{person:portraitOrder.indexOf(name),visit:'chief',action:'visit',body:visits[v.i][2],answer:(v.i>=9?otherAnswers:answers)[v.i%9],greeted:!!v.greeted,shift:a.id,name,at:v.at});
  }
  const phase=a.returned?2:a.dispatched?1:0;
  const label=work[a.task][phase],room=stories[a.scenario].place;
  const extra=['清点贸易站的订单','给会客室回话','整理桌边的便签','装订值班档案','核对中枢的交接单'];
  return show('阿米娅 · '+room, time%106<71?label:extra[(Math.floor(time/106)+a.id)%extra.length],{action:'log',phase});
 }
 return {picture,arrange,offset};
})();

const portraitOrder=["阿米娅","凯尔希","能天使","德克萨斯","拉普兰德","银灰","陈","斯卡蒂","W","棘刺","艾雅法拉","缪尔赛思","塞雷娅","迷迭香","逻各斯","史尔特尔","玛恩纳","令","可露希尔","煌","赫默","华法琳","临光","泥岩","伊芙利特","莫斯提马","夕","星熊","送葬人","伊内丝","黑键","黍","刻俄柏","早露","凛冬","赫德雷","铃兰","水月","重岳","流明","冻河","空弦","黑","鸿雪","远牙","蕾缪安","菲亚梅塔","提丰","莱伊","娜仁图亚","推进之王","风笛","嵯峨","忍冬","琴柳","焰尾","伺夜","谬因","霍尔海雅","异客","卡涅利安","林","初雪","澄闪","维伊","妮芙","真言","死芒","莫菲丝","灵知","安洁莉娜","星源","麦哲伦","电弧","魔王","遥","白铁","娜斯提","塑心","傀影","弑君者","老鲤","诗怀雅","温蒂","阿","歌蕾蒂娅","阿斯卡纶","国度","幽灵鲨","多萝西","望","闪灵","夜莺","苇草","缇缇","Mon3tr","瑕光","年","斥罪","森蚺","号角","杰西卡","信仰搅拌机","机械师","余","珊比","山","贝洛内","仇白","乌尔比安","佩佩","艾丽妮","锏","嘉维尔","薇薇安娜","赫拉格","左乐","帕拉斯","止颂","隐德来希","惊蛰","塔露拉","克莱门莎","白面鸮","红","克洛丝","蓝毒","白金","灰喉","陨星","羽毛笔","星极","炎客","极境","真理","烈夏","可颂","空","槐琥","雷蛇","芙兰卡","梅尔","锡兰","特米米","天火","亚叶","蜜蜡","巫恋","火神","崖心","吽","守林人","普罗旺斯","安哲拉","卡夫卡","见行者","暴行","狮蝎","食铁兽","砾","桃金娘","古米","阿消","玫兰莎","斑点","孑","安赛尔","芬","芙蓉","夜刀","黑角","讯使","蛇屠箱","角峰","格拉尼","因陀罗","断崖","柏喙","铸铁","海沫","龙舌兰","四月","苦艾","莱恩哈特","洛洛","爱丽丝","耶拉","和弦","戴菲恩","絮雨","桑葚","蜜莓","图耶","明椒","乌有","拜松","石棉","车尔尼","极光","雪雉","但书","海蒂","稀音","夜半","晓歌"];
