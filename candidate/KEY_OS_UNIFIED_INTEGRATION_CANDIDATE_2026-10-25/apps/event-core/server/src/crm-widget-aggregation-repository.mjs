const UUID=/^[0-9a-f]{8}-[0-9a-f]{3}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const denied=()=>Object.assign(new Error('forbidden'),{status:403});
const invalid=code=>Object.assign(new Error(code),{status:400});
function validate(principal){if(!principal||principal.active!==true||principal.role!=='manager'||!UUID.test(principal.userId||''))throw denied();}
function ratio(numerator,denominator){return denominator>0?Number((numerator/denominator*100).toFixed(1)):null;}
function numeric(value){const n=Number(value);return Number.isFinite(n)?n:0;}
export function createCrmWidgetAggregationRepository({salesAnalyticsRepository,marketingAnalyticsRepository}={}){
 if(!salesAnalyticsRepository||typeof salesAnalyticsRepository.getSalesAnalytics!=='function'||!marketingAnalyticsRepository||typeof marketingAnalyticsRepository.getMarketingAnalytics!=='function')throw new TypeError('widget_aggregation_sources_required');
 return Object.freeze({
  async getDashboard(principal,{from,to}={}){
   validate(principal);
   if(typeof from!=='string'||typeof to!=='string')throw invalid('invalid_date_range');
   const [sales,marketing]=await Promise.all([
    salesAnalyticsRepository.getSalesAnalytics(principal,{from,to}),
    marketingAnalyticsRepository.getMarketingAnalytics(principal,{from,to})
   ]);
   const summary=sales.summary||{},marketingSummary=marketing.summary||{};
   const leads=numeric(summary.leads_received),leadsWithBooking=numeric(summary.leads_with_booking);
   const bookings=numeric(summary.bookings),completed=numeric(summary.completed_deals),cancelled=numeric(summary.cancelled_bookings);
   const active=numeric(summary.active_bookings);
   const sources=(marketing.sources||[]).map(row=>({...row,booking_conversion_percent:ratio(numeric(row.leads_with_booking),numeric(row.leads)),completion_percent:ratio(numeric(row.completed_deals),numeric(row.bookings))}));
   const agents=(sales.agents||[]).map(agent=>{
    const activity=(sales.agentActivity||[]).find(item=>item.agent_id===agent.agent_id)||{};
    return {...agent,...activity,agent_id:agent.agent_id,agent_name:agent.agent_name||activity.agent_name};
   });
   return Object.freeze({
    period:{from:sales.from,to:sales.to},
    summary:{...summary,utm_attributed_leads:numeric(marketingSummary.utm_attributed_leads)},
    agentActivity:sales.agentActivity||[],
    metrics:[
     {key:'leads_received',label:'Получено лидов',value:leads,unit:'count'},
     {key:'bookings',label:'Бронирования',value:bookings,unit:'count'},
     {key:'booking_conversion',label:'Конверсия в бронирование',value:ratio(leadsWithBooking,leads),unit:'percent'},
     {key:'completed_deals',label:'Завершённые сделки',value:completed,unit:'count'},
     {key:'completion_conversion',label:'Доля завершённых бронирований',value:ratio(completed,bookings),unit:'percent'},
     {key:'cancelled_bookings',label:'Отменённые бронирования',value:cancelled,unit:'count'},
     {key:'active_bookings',label:'Активные бронирования',value:active,unit:'count'},
     {key:'utm_attributed_leads',label:'Лиды с UTM-атрибуцией',value:numeric(marketingSummary.utm_attributed_leads),unit:'count'}
    ],
    funnel:[
     {key:'leads',label:'Лиды',value:leads},
     {key:'booked_leads',label:'Лиды с бронированием',value:leadsWithBooking,conversion_percent:ratio(leadsWithBooking,leads)},
     {key:'completed_leads',label:'Лиды с завершённой сделкой',value:numeric(summary.leads_completed),conversion_percent:ratio(numeric(summary.leads_completed),leads)}
    ],
    sources,agents,stageDurations:sales.stageDurations||[],
    marketing:{summary:marketingSummary,campaigns:marketing.campaigns||[],spendRows:marketing.spendRows||[]}
   });
  }
 });
}
