// Берёт ссылки на картинки из AniList при запуске сервера
const fs=require('fs');
const QUERY=`query($p:Int){Page(page:$p,perPage:25){media(type:ANIME,format:TV,sort:POPULARITY_DESC,isAdult:false,genre_not_in:["Ecchi","Hentai"]){
title{romaji english} synonyms bannerImage streamingEpisodes{thumbnail}
relations{edges{relationType}} characters(role:MAIN,perPage:4){nodes{image{large}}}}}}`;
module.exports=async function(Q){
  const diffs=['easy','medium','hard','otaku'],out=[];
  for(let p=1;p<=12;p++){
    try{
      const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:QUERY,variables:{p}})});
      if(!r.ok)throw new Error(r.status);
      for(const m of (await r.json()).data.Page.media){
        if(m.relations.edges.some(e=>e.relationType==='PREQUEL'))continue; // без 2-х сезонов
        const answer=m.title.english||m.title.romaji,diff=diffs[Math.floor((p-1)/3)];
        const alt=[m.title.romaji,...m.synonyms].filter(Boolean);
        const add=(mode,img)=>img&&out.push({mode,diff,answer,alt,img});
        add('scenes',m.bannerImage);
        m.streamingEpisodes.slice(1,5).forEach(e=>add('scenes',e.thumbnail));
        m.characters.nodes.forEach(c=>add('chars',/default/.test(c.image.large)?null:c.image.large));
      }
    }catch(e){console.log('AniList, страница',p,e.message)}
    Q.push(...out.splice(0));
    fs.writeFileSync('moments.json',JSON.stringify(Q.filter(q=>q.img),null,1));
    await new Promise(r=>setTimeout(r,2500));
  }
  console.log('Картинок загружено:',Q.filter(q=>q.img).length);
};
