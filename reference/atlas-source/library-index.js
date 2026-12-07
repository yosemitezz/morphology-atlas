const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const pdf='https://openstax.org/details/books/anatomy-and-physiology-2e';
function link(label,url){const a=node('a',label);a.href=url;a.target='_blank';a.rel='noreferrer';return a}
let goals;
export async function mountBook(root,book,sourceLinks){
  const intro=node('div');intro.className='bookIntro';
  intro.append(node('h3','OpenStax《解剖学与生理学》第 2 版'),node('p','本科教材全文 · 中文分节索引 · 英文学习目标'),link('打开本机教材',pdf),link('本科局部解剖 · 156 项学习目标','syllabus.html'));
  const credit=node('p','J. Gordon Betts 等，OpenStax，Rice University。');credit.className='minor';credit.append(link('Access for free at openstax.org.','https://openstax.org/details/books/anatomy-and-physiology-2e'),link('CC BY-NC-SA 4.0','https://creativecommons.org/licenses/by-nc-sa/4.0/'));intro.append(credit);
  const input=node('input');input.type='search';input.placeholder='按中文章节、英文术语或学习目标搜索';input.ariaLabel='检索整本教材的章节和目标';input.className='bookSearch';
  const list=node('div'),status=node('p');status.className='minor';status.setAttribute('role','status');
  root.append(intro,input,status,list);
  const further=node('details');further.append(node('summary','局部解剖与术语参考（联网）'));for(const [label,url] of sourceLinks)further.append(link(label,url));root.append(further);
  let byNumber=new Map(),totalGoals=0;
  function fill(){
    const query=input.value.trim().toLowerCase();list.replaceChildren();let num=0;
    for(const chapter of book){
      const group=node('details');group.append(node('summary',chapter.n+'　'+chapter.title));
      const whole=query&&chapter.title.toLowerCase().includes(query);
      for(const section of chapter.sections){
        const objectives=byNumber.get(section.num)?.objectives||[];
        const label=section.num+'　'+section.zh;const nameMatch=!query||whole||(label+' '+section.en).toLowerCase().includes(query);
        const matches=nameMatch?objectives:objectives.filter(x=>x.toLowerCase().includes(query));if(!nameMatch&&!matches.length)continue;
        const row=node('div');row.className='bookSection';const a=link(label,pdf+'#page='+section.page);a.title=section.en;row.append(a);
        if(matches.length){
          const goals=node('details');goals.className='sectionGoals';goals.append(node('summary',query&&!nameMatch?'匹配目标 · '+matches.length:'学习目标 · '+objectives.length));
          const ul=node('ul');for(const objective of matches)ul.append(node('li',objective));
          goals.open=!!query&&!nameMatch;goals.append(ul);row.append(goals);
        }
        group.append(row);num++;
      }
      if(group.children.length>1){group.open=!!query;list.append(group)}
    }
    status.textContent=query?'匹配 '+num+' 节':book.length+' 章 · '+num+' 节'+(totalGoals?' · '+totalGoals+' 条学习目标':'');
  }
  input.oninput=fill;fill();
  try{
    goals??=fetch('library/study-objectives.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{goals=null;throw e});
    const rows=await goals;if(!list.isConnected)return;byNumber=new Map(rows.map(s=>[s.num,s]));totalGoals=rows.reduce((n,s)=>n+s.objectives.length,0);fill();
  }catch{if(list.isConnected)status.textContent+=' · 学习目标暂时无法载入，可直接查阅教材'}
}
