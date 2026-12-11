const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function validate(principal){if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();}
function ratio(numerator,denominator){return denominator>0?Number((numerator/denominator*100).toFixed(1)):null;}
function numeric(value){const n=Number(value);return Number.isFinite(n)?n:0;}
function validateRange(from,to){
 const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T00:00:00.000Z'))&&new Date(value+'T00:00:00.000Z').toISOString().slice(0,10)===value;
 if(!valid(from)||!valid(to)||from>to)throw invalid('invalid_date_range');
 const days=(Date.parse(to+'T00:00:00.000Z')-Date.parse(from+'T00:00:00.000Z'))/86400000+1;
 if(days>366)throw invalid('date_range_too_large');
}
function previousPeriod(from,to){
 const start=new Date(from+'T00:00:00.000Z'),end=new Date(to+'T00:00:00.000Z');
 const days=Math.round((end-start)/86400000)+1;
 const previousEnd=new Date(start.getTime()-86400000);
 const previousStart=new Date(previousEnd.getTime()-(days-1)*86400000);
 return {from:previousStart.toISOString().slice(0,10),to:previousEnd.toISOString().slice(0,10)};
}
function compareMetric(current,previous){
 if(current==null||previous==null)return {current,previous,delta:null,deltaPercent:null};
 const delta=Number((current-previous).toFixed(1));
 return {current,previous,delta,deltaPercent:previous===0?null:Number((delta/Math.abs(previous)*100).toFixed(1))};
}
function compareCount(current,previous){
 const now=numeric(current),before=numeric(previous);
 return {current:now,previous:before,delta:now-before};
}
function compareHours(current,previous){
 if(current==null||previous==null)return {current:current??null,previous:previous??null,delta:null};
 const now=numeric(current),before=numeric(previous);
 return {current:now,previous:before,delta:Number((now-before).toFixed(1))};
}
function compareAgentRows(currentRows=[],previousRows=[],fields=[],kind='count'){
 const current=new Map(currentRows.filter(row=>typeof row?.agent_id==='string'&&row.agent_id).map(row=>[row.agent_id,row]));
 const previous=new Map(previousRows.filter(row=>typeof row?.agent_id==='string'&&row.agent_id).map(row=>[row.agent_id,row]));
 const ids=new Set([...current.keys(),...previous.keys()]);
 return [...ids].map(agentId=>{
  const now=current.get(agentId)||{},before=previous.get(agentId)||{};
  const row={agent_id:agentId,agent_name:now.agent_name||before.agent_name||'Агент'};
  for(const field of fields)row[field]=kind==='hours'?compareHours(now[field],before[field]):compareCount(now[field],before[field]);
  return row;
 }).sort((a,b)=>String(a.agent_name).localeCompare(String(b.agent_name)));
}
function compareSourceRows(currentRows=[],previousRows=[]){
 const key=row=>JSON.stringify([row?.source||'',row?.channel||'']);
 const current=new Map(currentRows.map(row=>[key(row),row]));
 const previous=new Map(previousRows.map(row=>[key(row),row]));
 const keys=new Set([...current.keys(),...previous.keys()]);
 return [...keys].map(id=>{
  const now=current.get(id)||{},before=previous.get(id)||{};
  return {
   source:now.source??before.source??'',channel:now.channel??before.channel??'',
   leads:compareCount(now.leads,before.leads),
   first_response_rate:compareMetric(ratio(numeric(now.leads_with_first_response),numeric(now.leads)),ratio(numeric(before.leads_with_first_response),numeric(before.leads))),
   average_first_response_hours:compareHours(now.average_first_response_hours,before.average_first_response_hours),
   median_first_response_hours:compareHours(now.median_first_response_hours,before.median_first_response_hours),
   booking_conversion:compareMetric(ratio(numeric(now.leads_with_booking),numeric(now.leads)),ratio(numeric(before.leads_with_booking),numeric(before.leads))),
   completed_lead_conversion:compareMetric(ratio(numeric(now.leads_with_completed_deal),numeric(now.leads)),ratio(numeric(before.leads_with_completed_deal),numeric(before.leads))),
   booking_cancellation_rate:compareMetric(ratio(numeric(now.cancelled_bookings),numeric(now.bookings)),ratio(numeric(before.cancelled_bookings),numeric(before.bookings))),
   booking_completion_rate:compareMetric(ratio(numeric(now.completed_deals),numeric(now.bookings)),ratio(numeric(before.completed_deals),numeric(before.bookings))),
   average_lead_to_booking_hours:compareHours(now.average_lead_to_booking_hours,before.average_lead_to_booking_hours),
   median_lead_to_booking_hours:compareHours(now.median_lead_to_booking_hours,before.median_lead_to_booking_hours),
   average_booking_to_completion_hours:compareHours(now.average_booking_to_completion_hours,before.average_booking_to_completion_hours),
   median_booking_to_completion_hours:compareHours(now.median_booking_to_completion_hours,before.median_booking_to_completion_hours)
  };
 }).sort((a,b)=>String(a.source).localeCompare(String(b.source))||String(a.channel).localeCompare(String(b.channel)));
}
function compareStageTransitionRows(currentRows=[],previousRows=[]){
 const key=row=>JSON.stringify([row?.stage||'',row?.to_stage??null]);
 const current=new Map(currentRows.map(row=>[key(row),row]));
 const previous=new Map(previousRows.map(row=>[key(row),row]));
 const keys=new Set([...current.keys(),...previous.keys()]);
 return [...keys].map(id=>{
  const now=current.get(id)||{},before=previous.get(id)||{};
  return {
   stage:now.stage??before.stage??'',to_stage:now.to_stage??before.to_stage??null,
   entered_deals:compareCount(now.entered_deals,before.entered_deals),
   transitioned_deals:compareCount(now.transitioned_deals,before.transitioned_deals),
   not_advanced_by_period_end:compareCount(now.not_advanced_by_period_end,before.not_advanced_by_period_end),
   transition_rate_percent:compareMetric(now.transition_rate_percent==null?null:numeric(now.transition_rate_percent),before.transition_rate_percent==null?null:numeric(before.transition_rate_percent))
  };
 }).sort((a,b)=>String(a.stage).localeCompare(String(b.stage))||String(a.to_stage||'').localeCompare(String(b.to_stage||'')));
}
export function createCrmWidgetAggregationRepository({salesAnalyticsRepository,marketingAnalyticsRepository}={}){
 if(!salesAnalyticsRepository||typeof salesAnalyticsRepository.getSalesAnalytics!=='function'||!marketingAnalyticsRepository||typeof marketingAnalyticsRepository.getMarketingAnalytics!=='function')throw new TypeError('widget_aggregation_sources_required');
 return Object.freeze({
  async getDashboard(principal,{from,to,compare='none'}={}){
   validate(principal);
   if(!['none','previous'].includes(compare))throw invalid('invalid_comparison_mode');
   validateRange(from,to);
   const previous=compare==='previous'?previousPeriod(from,to):null;
   const requests=[
    salesAnalyticsRepository.getSalesAnalytics(principal,{from,to}),
    marketingAnalyticsRepository.getMarketingAnalytics(principal,{from,to})
   ];
   if(previous)requests.push(
    salesAnalyticsRepository.getSalesAnalytics(principal,previous),
    marketingAnalyticsRepository.getMarketingAnalytics(principal,previous)
   );
   const [sales,marketing,previousSales,previousMarketing]=await Promise.all(requests);
   const summary=sales.summary||{},marketingSummary=marketing.summary||{};
   const leads=numeric(summary.leads_received),leadsWithBooking=numeric(summary.leads_with_booking);
   const bookings=numeric(summary.bookings),completed=numeric(summary.completed_deals),cancelled=numeric(summary.cancelled_bookings);
   const active=numeric(summary.active_bookings);
   const responseSummary=sales.responseSummary||{leads_with_first_response:0,average_first_response_hours:null,median_first_response_hours:null};
   const firstResponses=numeric(responseSummary.leads_with_first_response);
   const averageFirstResponseHours=responseSummary.average_first_response_hours==null?null:numeric(responseSummary.average_first_response_hours);
   const medianFirstResponseHours=responseSummary.median_first_response_hours==null?null:numeric(responseSummary.median_first_response_hours);
   const showings=sales.showings||{summary:{},agentActivity:[]};
   const showingSummary=showings.summary||{};
   const showingComparisonKeys=['appointments','upcoming','awaiting_result','held','buyer_no_show','other_not_held','cancelled','held_follow_up_denominator','held_follow_up_covered','no_show_recontact_required','no_show_recontact_covered','overdue_follow_up_tasks'];
   const showingsComparison=previous?{
    period:previous,
    summary:Object.fromEntries(showingComparisonKeys.map(key=>[key,compareCount(showingSummary[key],previousSales.showings?.summary?.[key])])),
    agentActivity:compareAgentRows(showings.agentActivity||[],previousSales.showings?.agentActivity||[],['appointments','upcoming','awaiting_result','held','buyer_no_show','other_not_held','cancelled','held_follow_up_covered','no_show_recontact_covered','overdue_follow_up_tasks'])
   }:null;
   const enrichQuality=row=>({...row,first_response_rate_percent:ratio(numeric(row.leads_with_first_response),numeric(row.leads)),booking_conversion_percent:ratio(numeric(row.leads_with_booking),numeric(row.leads)),completed_lead_conversion_percent:ratio(numeric(row.leads_with_completed_deal),numeric(row.leads)),booking_cancellation_rate_percent:ratio(numeric(row.cancelled_bookings),numeric(row.bookings)),booking_completion_rate_percent:ratio(numeric(row.completed_deals),numeric(row.bookings))});
   const sources=(marketing.sources||[]).map(enrichQuality),campaigns=(marketing.campaigns||[]).map(enrichQuality);
   const agentRows=new Map();
   for(const agent of sales.agents||[]){
    if(typeof agent?.agent_id!=='string'||!agent.agent_id)continue;
    agentRows.set(agent.agent_id,{...agent});
   }
   for(const activity of sales.agentActivity||[]){
    if(typeof activity?.agent_id!=='string'||!activity.agent_id)continue;
    const existing=agentRows.get(activity.agent_id)||{};
    agentRows.set(activity.agent_id,{
     ...existing,...activity,agent_id:activity.agent_id,
     agent_name:existing.agent_name||activity.agent_name,
     bookings:numeric(existing.bookings),completed:numeric(existing.completed),
     cancelled:numeric(existing.cancelled),active:numeric(existing.active)
    });
   }
   const agents=[...agentRows.values()].sort((a,b)=>
    numeric(b.bookings)-numeric(a.bookings)||
    String(a.agent_name||'').localeCompare(String(b.agent_name||''))
   );
   return Object.freeze({
    period:{from:sales.from,to:sales.to},
    summary:{...summary,utm_attributed_leads:numeric(marketingSummary.utm_attributed_leads)},
    agentActivity:sales.agentActivity||[],
    showings:{summary:showingSummary,agentActivity:showings.agentActivity||[]},
    showingsComparison,
    metrics:[
     {key:'leads_received',label:'Получено лидов',value:leads,unit:'count'},
     {key:'bookings',label:'Бронирования',value:bookings,unit:'count'},
     {key:'booking_conversion',label:'Конверсия в бронирование',value:ratio(leadsWithBooking,leads),unit:'percent'},
     {key:'completed_deals',label:'Завершённые сделки',value:completed,unit:'count'},
     {key:'completion_conversion',label:'Доля завершённых бронирований',value:ratio(completed,bookings),unit:'percent'},
     {key:'cancelled_bookings',label:'Отменённые бронирования',value:cancelled,unit:'count'},
     {key:'leads_with_cancelled_booking',label:'Лиды с отменённой бронью',value:numeric(marketingSummary.leads_with_cancelled_booking),unit:'count'},
     {key:'booking_cancellation_rate',label:'Доля отменённых броней',value:marketingSummary.booking_cancellation_rate_percent==null?null:numeric(marketingSummary.booking_cancellation_rate_percent),unit:'percent'},
     {key:'booking_completion_rate',label:'Доля завершённых броней',value:marketingSummary.booking_completion_rate_percent==null?null:numeric(marketingSummary.booking_completion_rate_percent),unit:'percent'},
     {key:'active_bookings',label:'Активные бронирования',value:active,unit:'count'},
     {key:'utm_attributed_leads',label:'Лиды с UTM-атрибуцией',value:numeric(marketingSummary.utm_attributed_leads),unit:'count'},
     {key:'leads_with_first_response',label:'Лиды с первым ответом',value:firstResponses,unit:'count'},
     {key:'first_response_rate',label:'Доля лидов с первым ответом',value:ratio(firstResponses,leads),unit:'percent'},
     {key:'average_first_response_hours',label:'Среднее время первого ответа',value:averageFirstResponseHours,unit:'hours'},
     {key:'median_first_response_hours',label:'Медианное время первого ответа',value:medianFirstResponseHours,unit:'hours'}
    ],
    funnel:[
     {key:'leads',label:'Лиды',value:leads},
     {key:'booked_leads',label:'Лиды с бронированием',value:leadsWithBooking,conversion_percent:ratio(leadsWithBooking,leads)},
     {key:'completed_leads',label:'Лиды с завершённой сделкой',value:numeric(summary.leads_completed),conversion_percent:ratio(numeric(summary.leads_completed),leads)}
    ],
    sources,campaigns,sourceComparison:previous?compareSourceRows(marketing.sources||[],previousMarketing.sources||[]):[],agents,stageCounts:sales.stageCounts||[],stageBottlenecks:sales.stageBottlenecks||[],stageDurations:sales.stageDurations||[],stageTransitions:sales.stageTransitions||[],stageTransitionComparison:previous?compareStageTransitionRows(sales.stageTransitions||[],previousSales.stageTransitions||[]):[],
    agentOutcomeComparison:previous?compareAgentRows(sales.agents||[],previousSales.agents||[],['bookings','completed','cancelled','active']):[],
    agentActivityComparison:previous?compareAgentRows(sales.agentActivity||[],previousSales.agentActivity||[],['first_responses','outbound_interactions','meetings_logged','completed_tasks']):[],
    agentResponseTimeComparison:previous?compareAgentRows(sales.agentActivity||[],previousSales.agentActivity||[],['average_first_response_hours','median_first_response_hours'],'hours'):[],
    comparison:previous?{
     period:previous,
     metrics:{
      leads_received:compareMetric(leads,numeric(previousSales.summary?.leads_received)),
      bookings:compareMetric(bookings,numeric(previousSales.summary?.bookings)),
      booking_conversion:compareMetric(ratio(leadsWithBooking,leads),ratio(numeric(previousSales.summary?.leads_with_booking),numeric(previousSales.summary?.leads_received))),
      completed_deals:compareMetric(completed,numeric(previousSales.summary?.completed_deals)),
      completion_conversion:compareMetric(ratio(completed,bookings),ratio(numeric(previousSales.summary?.completed_deals),numeric(previousSales.summary?.bookings))),
      cancelled_bookings:compareMetric(cancelled,numeric(previousSales.summary?.cancelled_bookings)),
      booking_cancellation_rate:compareMetric(marketingSummary.booking_cancellation_rate_percent==null?null:numeric(marketingSummary.booking_cancellation_rate_percent),previousMarketing.summary?.booking_cancellation_rate_percent==null?null:numeric(previousMarketing.summary.booking_cancellation_rate_percent)),
      booking_completion_rate:compareMetric(marketingSummary.booking_completion_rate_percent==null?null:numeric(marketingSummary.booking_completion_rate_percent),previousMarketing.summary?.booking_completion_rate_percent==null?null:numeric(previousMarketing.summary.booking_completion_rate_percent)),
      active_bookings:compareMetric(active,numeric(previousSales.summary?.active_bookings)),
      utm_attributed_leads:compareMetric(numeric(marketingSummary.utm_attributed_leads),numeric(previousMarketing.summary?.utm_attributed_leads)),
      leads_with_first_response:compareMetric(firstResponses,numeric(previousSales.responseSummary?.leads_with_first_response)),
      first_response_rate:compareMetric(ratio(firstResponses,leads),ratio(numeric(previousSales.responseSummary?.leads_with_first_response),numeric(previousSales.summary?.leads_received))),
      average_first_response_hours:compareMetric(averageFirstResponseHours,previousSales.responseSummary?.average_first_response_hours==null?null:numeric(previousSales.responseSummary.average_first_response_hours)),
      median_first_response_hours:compareMetric(medianFirstResponseHours,previousSales.responseSummary?.median_first_response_hours==null?null:numeric(previousSales.responseSummary.median_first_response_hours))
     }
    }:null,
    marketing:{summary:marketingSummary,campaigns:marketing.campaigns||[],spendRows:marketing.spendRows||[]}
   });
  }
 });
}
