(() => {
  'use strict';
  const data = window.POSTER_DATA;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const fmt = (value, digits = 2) => Number(value).toFixed(digits);
  const labels = {text_quality:'文字质量',image_quality:'图片质量',layout_composition:'布局构图',instruction_adherence:'需求遵循',aesthetics_impact:'整体美观'};
  const issueLabels = {excessive_empty_space:'留白过大',weak_hierarchy:'信息层次弱',low_contrast:'对比不足',text_occlusion:'文字遮挡',missing_required_content:'内容遗漏',wrong_visual_style:'风格偏离',misalignment:'对齐不佳',decorative_clutter:'装饰杂乱',text_too_small:'文字过小',image_artifacts:'素材瑕疵'};
  const domainLabels = {'Technology & Innovation':'科技创新','Science & Discovery':'科学探索','History & Culture':'历史文化','Education & Learning':'教育学习','Art & Creativity':'艺术创意','Business & Finance':'商业金融','Lifestyle & Hobbies':'生活兴趣'};
  const modelLabels = {base:'训练前基座',trained:'我们训练后'};
  const modelNames = {base:'Qwen3-VL-8B-Instruct',trained:'posterAgent_v0'};
  const turnLabels = ['首稿','第一次修改','第二次修改','最终稿'];
  const allCases = [data.live, ...data.cases];
  let selected = data.cases[0];
  let turn = 3;
  let view = 'side';
  let page = 0;
  let domainMode = 'score';
  let filtered = data.cases;
  const pageSize = 6;
  const presets = [
    ['aurora-live','最新生成 · AURORA'],['d0_m024_v000','技术蓝图 · LEO-SYNC'],
    ['d0_m024_v009','训练前基座胜出'],['d6_m049_v002','修改退步案例'],['d5_m031_v006','训练后最高分'],
  ];

  function initializeMetrics() {
    const b = data.metrics.base, t = data.metrics.trained, c = data.comparison;
    $('stats').innerHTML = [
      ['◉','最终海报有效率',`${fmt(t.final_valid_rate*100,1)}<em>%</em>`,`<span class="positive">↑ ${fmt(c.validity_difference_percentage_points,1)} 个百分点</span>原始 40.0%`],
      ['↗','同需求的视觉评分提升',`+${fmt(c.matched_final_means.trained-c.matched_final_means.base)}`,`双方均有效的 80 组 · ${fmt(c.matched_final_means.base)} → ${fmt(c.matched_final_means.trained)}`],
      ['◈','图像盲评：训练后胜出',`${c.visual_blind_verdicts.trained}<em> / 80 组</em>`,'原始胜 4 · 平局 1 · 顺序敏感 6'],
      ['▦','完整留出测试需求',`200<em> 条</em>`,'20 个未见元主题 · 7 个领域'],
    ].map(([icon,label,value,foot])=>`<article class="stat-card"><div class="stat-label"><span class="mini-icon" aria-hidden="true">${icon}</span>${label}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`).join('');
    $('hero-base').src = data.live.models.base.turns[3].thumb;
    $('hero-trained').src = data.live.models.trained.turns[3].thumb;
    $('dimension-chart').innerHTML = Object.entries(labels).map(([key,label]) => {
      const values = c.matched_final_dimensions;
      return `<div class="dimension-row"><span class="dimension-name">${label}</span><div class="dimension-bars">${['base','trained'].map(m=>`<div class="bar-track ${m}" style="--bar:${values[m][key]/9*100}%" aria-label="${modelLabels[m]}${label} ${fmt(values[m][key])}分"><i class="bar-fill ${m}"></i><b>${fmt(values[m][key])}</b></div>`).join('')}</div></div>`;
    }).join('');
    const verdicts = [['trained','训练后胜出','#279974'],['base','训练前基座胜出','#8497b0'],['tie','平局','#c6cdd2'],['order_sensitive','顺序敏感','#c69954']];
    $('blind-chart').innerHTML = `<div class="stacked-bar" aria-label="80组盲评结果">${verdicts.map(([key,label,color])=>`<i style="width:${c.visual_blind_verdicts[key]/80*100}%;background:${color}" title="${label} ${c.visual_blind_verdicts[key]}组"></i>`).join('')}</div><div class="blind-legend">${verdicts.map(([key,label,color])=>`<span><i class="legend-dot" style="background:${color}"></i>${label}<strong>${c.visual_blind_verdicts[key]}</strong></span>`).join('')}</div>`;
    const rows = [
      ['可解析出设计元素的 JSON 动作',`${b.json_valid_actions}/800（41%）`,`${t.json_valid_actions}/800（100%）`,'+472 次 / +59.0 个百分点'],
      ['完整有效动作',`${b.valid_actions}/800`,`${t.valid_actions}/800`,'+475 次 / +59.375 个百分点'],
      ['结构有效的最终海报',`${b.final_valid}/200（40%）`,`${t.final_valid}/200（99.5%）`,'+119 张 / +59.5 个百分点'],
      ['首稿均分，失败计 0',fmt(b.quality_by_turn[0],3),fmt(t.quality_by_turn[0],3),signed(t.quality_by_turn[0]-b.quality_by_turn[0])],
      ['最终均分，失败计 0',fmt(b.final_score,3),fmt(t.final_score,3),signed(t.final_score-b.final_score)],
      ['同一批有效配对最终均分',fmt(c.matched_final_means.base,4),fmt(c.matched_final_means.trained,4),signed(c.matched_final_means.trained-c.matched_final_means.base)],
      ['本标准下最终五维均分 ≥7','0/200','0/200','0'],
      ['修改后提升 / 持平 / 下降',`${b.refinement_improved} / ${b.refinement_tied} / ${b.refinement_regressed}`,`${t.refinement_improved} / ${t.refinement_tied} / ${t.refinement_regressed}`,'+37 / −74 / +37'],
      ['动作生成被长度上限截断',`${b.truncated_actions}/800`,`${t.truncated_actions}/800`,'−7 次'],
      ['动作生成 token 总数',b.tokens.toLocaleString(),t.tokens.toLocaleString(),'+135,423（约 +16.6%）'],
    ];
    $('metrics-table').innerHTML = rows.map(row=>`<tr>${row.map((value,i)=>`<${i?'td':'th'} scope="${i?'col':'row'}">${esc(value)}</${i?'td':'th'}>`).join('')}</tr>`).join('');
    const protocol = [
      ['训练前基座',modelNames.base],['我们训练后的模型',modelNames.trained+' · 3 epochs / 276 步 SFT'],
      ['SFT 数据','2,944 条四轮专家轨迹 / 11,776 条动作样本'],['共同设置','相同提示词、processor、采样参数与生图服务'],
      ['采样','temperature 1.0 / top_p 0.95 / max_tokens 8192'],
      ['素材 / 裁判','Gemini 3.1 Flash Image / Gemini 3.1 Pro Preview'],
      ['评估规则','每轮五维评分，首末修改比较，最终双顺序盲评'],['统计区间','按 20 个元主题整组 bootstrap：全量均分差 +3.466，95% 区间 [+3.135, +3.788]'],
      ['完整性核验','200 条需求、1,600 次动作与评分、1,128 张逐轮输出 PNG 已核验'],
    ];
    $('protocol-list').innerHTML = protocol.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
    renderDomainChart();
    renderRoundChart();
    renderPaperComparison();
  }

  function signed(value, digits=3) { return `${value>0?'+':''}${fmt(value,digits)}`; }

  function renderPaperComparison() {
    const p=data.paper.models,t=data.metrics.trained;
    const strongest=data.paper.baselines.reduce((a,b)=>a.overall>b.overall?a:b);
    const cards=[['论文最高 baseline',strongest.name,strongest.overall,'Table 1 的 9 个 baseline 中总体分最高'],['论文：Cold-Start','监督微调 SFT',p.cold_start.overall,'阶段上更接近我们目前的模型'],['论文：完整 PosterAgent','SFT + SARL',p.sarl.overall,'包含强化学习阶段'],['我们：posterAgent_v0','SFT · 自建 200 条测试',t.final_score,'失败计 0 · Gemini 3.1 Pro Preview']];
    $('paper-model-cards').innerHTML=cards.map(([title,stage,value,note],i)=>`<article class="paper-model-card ${i===3?'ours':''}"><h3>${esc(title)}</h3><p>${esc(stage)}</p><strong>${fmt(value,i===3?3:2)}</strong><span>${esc(note)}</span></article>`).join('');
    const rows=[...Object.entries(labels),['overall','总体均分']];
    $('paper-metrics-table').innerHTML=rows.map(([key,label])=>{
      const ours=key==='overall'?t.final_score:t.final_dimensions_valid_only[key]*t.final_valid_rate;
      const cold=key==='overall'?p.cold_start.overall:p.cold_start.scores[key];
      const sarl=key==='overall'?p.sarl.overall:p.sarl.scores[key];
      return `<tr${key==='overall'?' class="total-row"':''}><th scope="row">${label}</th><td class="our-value">${fmt(ours,3)}</td><td>${fmt(cold)}</td><td class="paper-delta">${signed(ours-cold)}</td><td>${fmt(sarl)}</td><td class="paper-delta">${signed(ours-sarl)}</td></tr>`;
    }).join('');
    $('paper-gap-note').textContent=`总体报告数值差：我们 − 论文 Cold-Start = ${signed(t.final_score-p.cold_start.overall)}；我们 − 论文完整 SARL = ${signed(t.final_score-p.sarl.overall)}。这些差值不是同条件性能差。论文数据据项目存档的 PMLR 正式版 Table 1（第 7 页）；维度按名称对应展示，评分细则也有差异。`;
    const methods=[...data.paper.baselines, ...['cold_start','sarl'].map(key=>({...p[key],group:'论文方法',role:p[key].stage}))];
    $('paper-baselines-table').innerHTML=methods.map(m=>`<tr class="${m.group==='论文方法'?'paper-author-row':''}"><th scope="row">${esc(m.name)}</th><td class="method-group">${esc(m.group)}</td>${Object.keys(labels).map(key=>`<td>${fmt(m.scores[key])}</td>`).join('')}<td class="method-overall">${fmt(m.overall)}</td><td class="paper-delta">${signed(t.final_score-m.overall)}</td></tr>`).join('')+`<tr class="our-baseline-row"><th scope="row">posterAgent_v0（我们）</th><td class="method-group">本次 SFT · 不同评测条件</td>${Object.keys(labels).map(key=>`<td>${fmt(t.final_dimensions_valid_only[key]*t.final_valid_rate,3)}</td>`).join('')}<td class="method-overall">${fmt(t.final_score,3)}</td><td>—</td></tr>`;
    const ood=data.paper.out_of_domain;
    $('paper-baselines-ood-table').innerHTML=ood.rows.map(m=>`<tr class="${m.group==='论文方法'?'paper-author-row':''}"><th scope="row">${esc(m.name)}</th><td class="method-group">${esc(m.group)}</td>${Object.keys(ood.dimension_labels).map(key=>`<td>${fmt(m.scores[key])}</td>`).join('')}<td class="method-overall">${fmt(m.overall)}</td></tr>`).join('')+'<tr class="our-baseline-row"><th scope="row">posterAgent_v0（我们）</th><td>未评测</td><td colspan="6">该基准暂无我们的评分</td></tr>';
  }

  function renderCaseScores() {
    const isLive=selected.id==='aurora-live';
    $('case-score-heading').textContent=`本组海报的逐项评分差异 · ${turnLabels[turn]}`;
    if(isLive){
      $('case-score-note').textContent='这组 AURORA 是独立新生成示例，未调用裁判评分，也不纳入 200 条测试统计。';
      $('case-score-table').innerHTML='<div class="unscored-note">两张实际海报可直接查看；本组评分与差值均为“未评分”。切换到 LEO-SYNC 或其他测试案例，可查看真实五维分数。</div>';
      return;
    }
    $('case-score-note').textContent='独立裁判 Gemini 3.1 Pro Preview 的评分，并非生成模型自报；各维度 1–9 分。无效动作没有五维评分，显示“—”，综合均分按规则记 0。差值 = 我们训练后 − 训练前基座。';
    const rows=[...Object.entries(labels),['overall','五维均分']].map(([key,label])=>{
      const values=['base','trained'].map(m=>{const r=selected.models[m];return key==='overall'?r.scores[turn]:(r.turns[turn].valid?r.turns[turn].dimensions[key]:null);});
      const delta=values.includes(null)?null:values[1]-values[0];
      const display=value=>value===null?'—（未评分）':fmt(value,key==='overall'?1:0);
      return `<tr><th scope="row">${label}</th><td>${display(values[0])}</td><td>${display(values[1])}</td><td class="${delta>0?'positive-delta':delta<0?'negative-delta':''}">${delta===null?'—':signed(delta,1)}</td></tr>`;
    }).join('');
    $('case-score-table').innerHTML=`<div class="table-scroll"><table><thead><tr><th>指标</th><th>训练前基座</th><th>我们训练后</th><th>差值</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function renderDomainChart() {
    const validity = domainMode === 'validity', max = validity ? 1 : 9;
    $('domain-chart').innerHTML = data.domains.map(d=>`<div class="domain-row"><div class="domain-name">${domainLabels[d.domain]}<span>${d.n} 条</span></div><div class="domain-bars">${['base','trained'].map(m=>{const value=validity?d.models[m].final_valid_rate:d.models[m].final_score;return `<div class="bar-track" title="${modelLabels[m]} ${validity?fmt(value*100,1)+'%':fmt(value)+' / 9'}"><i class="bar-fill ${m}" style="--bar:${value/max*100}%"></i></div>`;}).join('')}</div><div class="domain-values">${['base','trained'].map(m=>`<span>${validity?fmt(d.models[m].final_valid_rate*100,0)+'%':fmt(d.models[m].final_score)}</span>`).join('')}</div></div>`).join('');
    $('domain-note').textContent = validity ? '完整有效最终稿占比。商业金融领域训练后为 29/30，其余领域全部有效。' : '五维均分 / 9，失败计 0。测试集未包含健康领域。';
  }

  function renderRoundChart() {
    const x = [42,162,282,402], y = v => 221-v/9*184;
    const ticks = [0,3,6,9].map(v=>`<line x1="34" x2="416" y1="${y(v)}" y2="${y(v)}" stroke="#eaf0f2"/><text x="19" y="${y(v)+4}" font-size="10" text-anchor="middle" fill="#a1adb5">${v}</text>`).join('');
    const lines = ['base','trained'].map(m=>{const values=data.metrics[m].quality_by_turn,color=m==='base'?'#8497b0':'#279974';return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${values.map((v,i)=>`${x[i]},${y(v)}`).join(' ')}"/>${values.map((v,i)=>`<circle cx="${x[i]}" cy="${y(v)}" r="4" fill="white" stroke="${color}" stroke-width="2"><title>${modelLabels[m]} · ${turnLabels[i]}：${fmt(v,3)}</title></circle><text x="${x[i]}" y="${y(v)-12}" text-anchor="middle" fill="${color}" font-size="10">${fmt(v,2)}</text>`).join('')}`;}).join('');
    $('round-chart').innerHTML = `<svg viewBox="0 0 440 264" role="img" aria-label="训练前基座1.827到1.845分；我们训练后的模型5.286到5.311分，三轮修改净提升很小">${ticks}${lines}${['首稿','修改 1','修改 2','最终稿'].map((v,i)=>`<text x="${x[i]}" y="250" fill="#8b99a3" font-size="10" text-anchor="middle">${v}</text>`).join('')}</svg>`;
  }

  function titleOf(c) {
    if(c.id==='aurora-live') return 'AURORA DESIGN WEEK';
    const text=c.instruction;
    const quoted = text.match(/['“"]([^'”"\n]{5,110})['”"]/);
    return quoted ? quoted[1] : text.slice(0,100).replace(/\.$/,'');
  }

  function verdict(c) {
    if(c.id==='aurora-live') return {label:'独立新生成 · 未评分',className:'neutral',detail:'本次使用相同的几何海报 Prompt、采样设置与三次修改。该案例不计入 200 条测试统计。'};
    const v=c.pair_verdict;
    if(c.pair_kind!=='visual_blind') return {label:v==='tie'?'双方最终动作无效':'动作有效性判定',className:'neutral',detail:'至少一方最终动作无效，结果按动作有效性自动判定，未进行最终图像盲评。'};
    const map={trained:['图像盲评 · 训练后胜','', 'A/B 与 B/A 两次盲评均选择我们训练后的模型。'],base:['图像盲评 · 训练前基座胜','base-win','A/B 与 B/A 两次盲评均选择训练前基座。'],tie:['图像盲评 · 平局','neutral','两次盲评均未判断出明确优劣。'],order_sensitive:['盲评顺序敏感','amber','交换展示顺序后，裁判结果不一致，不判稳定胜出。']};
    const [label,className,detail]=map[v];return {label,className,detail};
  }

  function renderShowcase() {
    $('case-tabs').innerHTML=presets.map(([id,label])=>`<button type="button" data-case="${id}" class="${selected.id===id?'active':''}" aria-pressed="${selected.id===id}">${label}</button>`).join('');
    const isLive=selected.id==='aurora-live', v=verdict(selected);
    $('case-kicker').textContent=isLive?'LIVE GENERATION / 2026.12.03':`${selected.id} / ${domainLabels[selected.domain]||selected.domain}`;
    $('case-title').textContent=titleOf(selected);
    $('case-verdict').innerHTML=`<span class="verdict-label">${isLive?'':'最终稿：'}${esc(v.label)}</span>${esc(v.detail)}${isLive?'':`<p>当前${turnLabels[turn]}均分：基座 ${fmt(selected.models.base.scores[turn],1)} → 我们 ${fmt(selected.models.trained.scores[turn],1)}；差值 ${signed(selected.models.trained.scores[turn]-selected.models.base.scores[turn],1)}。</p>`}`;
    $('case-prompt').textContent=selected.instruction;
    $('prompt-case-id').textContent=`${selected.id} · 两张海报共同的用户需求`;
    $('case-system-prompt').textContent=isLive?data.live.system_prompt:data.system_prompt;
    $('case-protocol').textContent=isLive?'首稿 + 三次修改；相同逐轮种子 42/43/44/45；temperature=1，top_p=0.95；1000×1400。仅使用文字与几何元素，没有人工调整或工程修复。':'首稿 + 三次修改；双方共同 processor、提示词、采样设置和生图服务；修改接收自己的截图与渲染告警。事后裁判意见不回流给模型。本次评估没有额外模型重试或工程修复。';
    $('poster-grid').innerHTML=['base','trained'].map(m=>{
      const r=selected.models[m],t=r.turns[turn],score=isLive?'未评分':fmt(r.scores[turn],1)+' / 9';
      const valid=t.valid&&t.image;
      const image=valid?`<button type="button" class="poster-image-button" data-zoom="${m}" aria-label="放大${modelLabels[m]}${turnLabels[turn]}"><img src="${esc(t.image)}" width="1000" height="1400" alt="${esc(titleOf(selected))}，${modelLabels[m]}${turnLabels[turn]}"></button><a class="poster-download" href="${esc(t.original||t.image)}" download>下载${t.original?'PNG 原图':'高清图'} ↗</a>`:`<div class="invalid-poster"><div><strong>该动作未完整渲染</strong><p>本轮评分记为 0。<br>${esc((turn===3?r.warnings:[]).join('；')||'动作格式或参数未通过。')}</p></div></div>`;
      return `<figure class="poster-pane ${m}"><figcaption class="poster-caption"><div><span class="legend-dot ${m}"></span><strong>${modelLabels[m]}</strong><small>${modelNames[m]}</small></div><span class="score-label">${score}</span></figcaption>${image}${turn===3&&!isLive?`<p class="poster-evidence">${esc(r.evidence||'')}</p>`:''}</figure>`;
    }).join('');
    $('case-evidence').innerHTML=['base','trained'].map(m=>{
      const r=selected.models[m];
      return `<div><h4>${modelLabels[m]}</h4><p>${esc(isLive?'本次用于直观对照，未调用裁判评分。':r.evidence||'最终动作无效，按 0 分统计。')}</p>${r.priority_fix?`<p>优先改进：${esc(r.priority_fix)}</p>`:''}<p class="warning-line">最终渲染告警：${esc(r.warnings.length?r.warnings.join('；'):'无')}</p>${!isLive&&selected.pair_kind==='visual_blind'?`<p class="small">配对盲评说明：${esc(selected.pair_reasons?.[m==='base'?0:1]||'')}</p>`:''}</div>`;
    }).join('');
    renderCaseScores();
    const canSlide=['base','trained'].every(m=>selected.models[m].turns[turn].valid&&selected.models[m].turns[turn].image);
    const sliderButton=$('view-select').querySelector('[data-view="slider"]');
    sliderButton.disabled=!canSlide;sliderButton.title=canSlide?'':'本轮包含无效动作，请使用并排对比';
    if(!canSlide)view='side';
    $('poster-grid').hidden=view==='slider';$('wipe-area').hidden=view!=='slider';
    if(canSlide){$('wipe-base').src=selected.models.base.turns[turn].image;$('wipe-trained').src=selected.models.trained.turns[turn].image;}
    for(const b of $('view-select').querySelectorAll('button')){b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view));}
    for(const b of $('round-select').querySelectorAll('button')){b.classList.toggle('active',Number(b.dataset.turn)===turn);b.setAttribute('aria-pressed',String(Number(b.dataset.turn)===turn));}
  }

  function selectCase(id, scroll=false) {
    const candidate=allCases.find(c=>c.id===id);if(!candidate)return;
    selected=candidate;turn=3;renderShowcase();
    history.replaceState(null,'',`#case=${encodeURIComponent(id)}`);
    if(scroll)$('showcase').scrollIntoView({behavior:'smooth',block:'start'});
  }

  function openLightbox(model) {
    const t=selected.models[model].turns[turn];if(!t.valid||!t.image)return;
    $('lightbox-title').textContent=`${modelLabels[model]} · ${turnLabels[turn]} · ${titleOf(selected)}`;
    $('lightbox-image').src=t.image;$('lightbox-image').alt=$('lightbox-title').textContent;
    $('lightbox-download').href=t.original||t.image;
    $('lightbox').showModal();
  }

  function filterCases() {
    const query=$('search').value.trim().toLowerCase(),domain=$('domain-filter').value,result=$('result-filter').value;
    filtered=data.cases.filter(c=>{
      if(domain&&c.domain!==domain)return false;
      if(query){const search=[c.id,c.instruction,domainLabels[c.domain],c.models.trained.evidence,c.models.trained.priority_fix,...c.models.trained.issue_tags.map(t=>issueLabels[t]||t)].join(' ').toLowerCase();if(!search.includes(query))return false;}
      const t=c.models.trained,b=c.models.base;
      if(result==='bothvalid'&&!(t.valid&&b.valid))return false;
      if(result==='trainedwin'&&!(c.pair_kind==='visual_blind'&&c.pair_verdict==='trained'))return false;
      if(result==='basewin'&&!(c.pair_kind==='visual_blind'&&c.pair_verdict==='base'))return false;
      if(result==='sensitive'&&c.pair_verdict!=='order_sensitive')return false;
      if(result==='editbad'&&!(t.scores[3]<t.scores[0]))return false;
      if(result==='failed'&&t.valid)return false;
      return true;
    });
    const sort=$('sort').value;
    if(sort==='gain')filtered.sort((a,b)=>b.score_difference-a.score_difference);
    if(sort==='best')filtered.sort((a,b)=>b.models.trained.scores[3]-a.models.trained.scores[3]);
    if(sort==='worst')filtered.sort((a,b)=>a.models.trained.scores[3]-b.models.trained.scores[3]);
    if(sort==='edit')filtered.sort((a,b)=>(a.models.trained.scores[3]-a.models.trained.scores[0])-(b.models.trained.scores[3]-b.models.trained.scores[0]));
    page=0;renderGallery();
  }

  function renderGallery() {
    const pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.max(0,Math.min(page,pages-1));
    $('result-count').textContent=`共 ${filtered.length} / 200 条需求`;
    $('empty-state').hidden=filtered.length>0;
    $('gallery').innerHTML=filtered.slice(page*pageSize,(page+1)*pageSize).map(c=>{
      const v=verdict(c);
      const images=['base','trained'].map(m=>{
        const t=c.models[m].turns[3];
        return `<button type="button" data-open-case="${esc(c.id)}" aria-label="查看 ${esc(c.id)} ${modelLabels[m]}对比">${t.valid?`<img src="${esc(t.thumb)}" width="500" height="700" loading="lazy" alt="${esc(c.id)} ${modelLabels[m]}最终稿">`:'<div class="mini-invalid"><span>∅</span>最终动作无效<br>本项记 0 分</div>'}</button>`;
      }).join('');
      return `<article class="gallery-card"><div class="gallery-pair">${images}</div><div class="gallery-content"><div class="gallery-category"><span>${domainLabels[c.domain]} · ${esc(c.id)}</span><span class="verdict-chip ${v.className}">${esc(v.label.replace('图像盲评 · ',''))}</span></div><h3 class="gallery-title">${esc(titleOf(c))}</h3><div class="gallery-scores"><span class="score-pair">基座 <b>${fmt(c.models.base.scores[3],1)}</b><span>→</span>我们 <b>${fmt(c.models.trained.scores[3],1)}</b></span><button type="button" class="gallery-open" data-open-case="${esc(c.id)}">海报 + Prompt + 分差 ↗</button></div><div class="gallery-prompt"><span>对应 Prompt</span><p>${esc(c.instruction)}</p><details><summary>展开完整 Prompt</summary><p>${esc(c.instruction)}</p></details></div></div></article>`;
    }).join('');
    $('page-info').textContent=filtered.length?`显示第 ${page*pageSize+1}–${Math.min((page+1)*pageSize,filtered.length)} 条`:'显示 0 条';
    $('page-number').textContent=`${page+1} / ${pages}`;$('prev-page').disabled=page===0;$('next-page').disabled=page>=pages-1;
  }

  function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),2400);}

  initializeMetrics();
  for(const d of data.domains)$('domain-filter').add(new Option(domainLabels[d.domain],d.domain));
  const initialId=decodeURIComponent(location.hash.replace(/^#(?:case=)?/,''));
  if(allCases.some(c=>c.id===initialId))selected=allCases.find(c=>c.id===initialId);
  renderShowcase();renderGallery();
  $('domain-mode').addEventListener('click',event=>{const b=event.target.closest('[data-mode]');if(!b)return;domainMode=b.dataset.mode;for(const btn of $('domain-mode').querySelectorAll('button')){btn.classList.toggle('active',btn===b);btn.setAttribute('aria-pressed',String(btn===b));}renderDomainChart();});
  $('case-tabs').addEventListener('click',event=>{const b=event.target.closest('[data-case]');if(b)selectCase(b.dataset.case);});
  $('round-select').addEventListener('click',event=>{const b=event.target.closest('[data-turn]');if(b){turn=Number(b.dataset.turn);renderShowcase();}});
  $('view-select').addEventListener('click',event=>{const b=event.target.closest('[data-view]');if(b&&!b.disabled){view=b.dataset.view;renderShowcase();}});
  $('poster-grid').addEventListener('click',event=>{const b=event.target.closest('[data-zoom]');if(b)openLightbox(b.dataset.zoom);});
  $('wipe-range').addEventListener('input',event=>{const v=event.target.value;$('wipe-overlay').style.clipPath=`inset(0 0 0 ${v}%)`;$('wipe-divider').style.left=`${v}%`;});
  $('close-lightbox').addEventListener('click',()=>$('lightbox').close());
  $('lightbox').addEventListener('click',event=>{if(event.target===$('lightbox'))$('lightbox').close();});
  $('gallery').addEventListener('click',event=>{const b=event.target.closest('[data-open-case]');if(b)selectCase(b.dataset.openCase,true);});
  for(const id of ['search','domain-filter','result-filter','sort'])$(id).addEventListener('input',filterCases);
  $('reset-filters').addEventListener('click',()=>{for(const id of ['search','domain-filter','result-filter'])$(id).value='';$('sort').value='original';filterCases();});
  $('prev-page').addEventListener('click',()=>{page--;renderGallery();$('explorer').scrollIntoView({behavior:'smooth',block:'start'});});
  $('next-page').addEventListener('click',()=>{page++;renderGallery();$('explorer').scrollIntoView({behavior:'smooth',block:'start'});});
  $('copy-prompt').addEventListener('click',async()=>{try{if(navigator.clipboard){await navigator.clipboard.writeText(selected.instruction);}else{const t=document.createElement('textarea');t.value=selected.instruction;document.body.append(t);t.select();document.execCommand('copy');t.remove();}toast('Prompt 已复制');}catch{toast('复制未完成，可展开 Prompt 手动选择文字。');}});
  window.addEventListener('hashchange',()=>{const id=decodeURIComponent(location.hash.replace(/^#(?:case=)?/,''));const c=allCases.find(x=>x.id===id);if(c){selected=c;turn=3;renderShowcase();$('showcase').scrollIntoView();}});
})();
