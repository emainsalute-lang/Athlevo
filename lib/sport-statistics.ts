export type SportStatistic = { id:string; label:string; unit?:string; aggregation?:'sum'|'average'|'best' };

const statistics:Record<string,SportStatistic[]> = {
  football:[
    {id:'goals',label:'Goals'},{id:'assists',label:'Assists'},{id:'shots',label:'Shots'},{id:'shots_on_target',label:'Shots on target'},
    {id:'key_passes',label:'Key passes'},{id:'tackles',label:'Tackles'},{id:'interceptions',label:'Interceptions'},{id:'saves',label:'Saves'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  basketball:[
    {id:'points',label:'Points'},{id:'rebounds',label:'Rebounds'},{id:'assists',label:'Assists'},{id:'steals',label:'Steals'},
    {id:'blocks',label:'Blocks'},{id:'turnovers',label:'Turnovers'},{id:'fouls',label:'Fouls'},{id:'minutes',label:'Court time',unit:'min'},
  ],
  volleyball:[
    {id:'kills',label:'Kills'},{id:'attacks',label:'Attacks'},{id:'blocks',label:'Blocks'},{id:'aces',label:'Aces'},
    {id:'digs',label:'Digs'},{id:'assists',label:'Assists'},{id:'serve_errors',label:'Serve errors'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  handball:[
    {id:'goals',label:'Goals'},{id:'assists',label:'Assists'},{id:'shots',label:'Shots'},{id:'saves',label:'Saves'},
    {id:'steals',label:'Steals'},{id:'blocks',label:'Blocks'},{id:'turnovers',label:'Turnovers'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  tennis:[
    {id:'aces',label:'Aces'},{id:'double_faults',label:'Double faults'},{id:'winners',label:'Winners'},{id:'unforced_errors',label:'Unforced errors'},
    {id:'games_won',label:'Games won'},{id:'sets_won',label:'Sets won'},{id:'minutes',label:'Match time',unit:'min'},
  ],
  swimming:[
    {id:'events',label:'Events'},{id:'distance_m',label:'Distance',unit:'m'},{id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},
    {id:'strokes',label:'Strokes'},{id:'turns',label:'Turns'},{id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  athletics:[
    {id:'events',label:'Events'},{id:'mark',label:'Best mark'},{id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},
    {id:'attempts',label:'Attempts'},{id:'wind',label:'Wind',unit:'m/s'},{id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  gymnastics:[
    {id:'difficulty',label:'Difficulty score'},{id:'execution',label:'Execution score'},{id:'total_score',label:'Total score'},
    {id:'falls',label:'Falls'},{id:'elements',label:'Elements completed'},{id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  judo:[
    {id:'ippon',label:'Ippon'},{id:'waza_ari',label:'Waza-ari'},{id:'shido',label:'Shido'},{id:'wins',label:'Wins'},
    {id:'losses',label:'Losses'},{id:'match_seconds',label:'Match time',unit:'sec',aggregation:'average'},
  ],
  taekwondo:[
    {id:'points',label:'Points'},{id:'head_kicks',label:'Head kicks'},{id:'body_kicks',label:'Body kicks'},
    {id:'penalties',label:'Penalties'},{id:'wins',label:'Wins'},{id:'losses',label:'Losses'},
  ],
  karate:[
    {id:'points',label:'Points'},{id:'ippon',label:'Ippon'},{id:'waza_ari',label:'Waza-ari'},{id:'penalties',label:'Penalties'},
    {id:'wins',label:'Wins'},{id:'losses',label:'Losses'},
  ],
  boxing:[
    {id:'punches_landed',label:'Punches landed'},{id:'punches_thrown',label:'Punches thrown'},{id:'rounds_won',label:'Rounds won'},
    {id:'knockdowns',label:'Knockdowns'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  wrestling:[
    {id:'takedowns',label:'Takedowns'},{id:'exposure_points',label:'Exposure points'},{id:'escapes',label:'Escapes'},
    {id:'falls',label:'Falls'},{id:'wins',label:'Wins'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  rugby:[
    {id:'tries',label:'Tries'},{id:'conversions',label:'Conversions'},{id:'tackles',label:'Tackles'},{id:'carries',label:'Carries'},
    {id:'metres',label:'Metres gained',unit:'m'},{id:'turnovers',label:'Turnovers'},
  ],
  cricket:[
    {id:'runs',label:'Runs'},{id:'wickets',label:'Wickets'},{id:'catches',label:'Catches'},{id:'overs',label:'Overs'},
    {id:'balls_faced',label:'Balls faced'},{id:'strike_rate',label:'Strike rate',aggregation:'average'},
  ],
  hockey:[
    {id:'goals',label:'Goals'},{id:'assists',label:'Assists'},{id:'shots',label:'Shots'},{id:'saves',label:'Saves'},
    {id:'tackles',label:'Tackles'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  baseball:[
    {id:'hits',label:'Hits'},{id:'at_bats',label:'At bats'},{id:'runs',label:'Runs'},{id:'rbis',label:'RBIs'},
    {id:'strikeouts',label:'Strikeouts'},{id:'walks',label:'Walks'},
  ],
  softball:[
    {id:'hits',label:'Hits'},{id:'at_bats',label:'At bats'},{id:'runs',label:'Runs'},{id:'rbis',label:'RBIs'},
    {id:'strikeouts',label:'Strikeouts'},{id:'walks',label:'Walks'},
  ],
  badminton:[
    {id:'points_won',label:'Points won'},{id:'aces',label:'Aces'},{id:'service_errors',label:'Service errors'},
    {id:'winners',label:'Winners'},{id:'unforced_errors',label:'Unforced errors'},{id:'games_won',label:'Games won'},
  ],
  'table-tennis':[
    {id:'points_won',label:'Points won'},{id:'aces',label:'Aces'},{id:'service_errors',label:'Service errors'},
    {id:'winners',label:'Winners'},{id:'unforced_errors',label:'Unforced errors'},{id:'games_won',label:'Games won'},
  ],
  cycling:[
    {id:'distance_km',label:'Distance',unit:'km'},{id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},
    {id:'average_speed',label:'Average speed',unit:'km/h',aggregation:'average'},{id:'elevation_m',label:'Elevation',unit:'m'},
    {id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  fencing:[
    {id:'touches',label:'Touches'},{id:'hits_received',label:'Hits received'},{id:'bouts_won',label:'Bouts won'},
    {id:'penalties',label:'Penalties'},{id:'bout_seconds',label:'Bout time',unit:'sec',aggregation:'average'},
  ],
  archery:[
    {id:'score',label:'Score'},{id:'arrows',label:'Arrows'},{id:'tens',label:'10s'},{id:'x_rings',label:'X rings'},
    {id:'hits',label:'Hits'},{id:'personal_best',label:'Personal best'},
  ],
  weightlifting:[
    {id:'snatch_kg',label:'Snatch',unit:'kg',aggregation:'best'},{id:'clean_jerk_kg',label:'Clean & jerk',unit:'kg',aggregation:'best'},
    {id:'total_kg',label:'Total',unit:'kg',aggregation:'best'},{id:'attempts',label:'Attempts'},{id:'personal_best',label:'Personal best'},
  ],
  padel:[
    {id:'points_won',label:'Points won'},{id:'winners',label:'Winners'},{id:'unforced_errors',label:'Unforced errors'},
    {id:'aces',label:'Aces'},{id:'games_won',label:'Games won'},{id:'sets_won',label:'Sets won'},
  ],
  futsal:[
    {id:'goals',label:'Goals'},{id:'assists',label:'Assists'},{id:'shots',label:'Shots'},{id:'saves',label:'Saves'},
    {id:'tackles',label:'Tackles'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  'water-polo':[
    {id:'goals',label:'Goals'},{id:'assists',label:'Assists'},{id:'saves',label:'Saves'},{id:'steals',label:'Steals'},
    {id:'exclusions',label:'Exclusions drawn'},{id:'minutes',label:'Minutes',unit:'min'},
  ],
  rowing:[
    {id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},{id:'distance_m',label:'Distance',unit:'m'},
    {id:'stroke_rate',label:'Stroke rate',unit:'spm',aggregation:'average'},{id:'split_seconds',label:'Split',unit:'sec',aggregation:'best'},
    {id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  equestrian:[
    {id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},{id:'penalties',label:'Penalties'},
    {id:'faults',label:'Faults'},{id:'score',label:'Score'},{id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  skating:[
    {id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},{id:'points',label:'Points'},
    {id:'jumps',label:'Jumps completed'},{id:'falls',label:'Falls'},{id:'personal_best',label:'Personal best'},
  ],
  'american-football':[
    {id:'passing_yards',label:'Passing yards',unit:'yd'},{id:'touchdowns',label:'Touchdowns'},{id:'completions',label:'Completions'},
    {id:'tackles',label:'Tackles'},{id:'receptions',label:'Receptions'},{id:'interceptions',label:'Interceptions'},
  ],
  golf:[
    {id:'strokes',label:'Strokes'},{id:'putts',label:'Putts'},{id:'fairways_hit',label:'Fairways hit'},
    {id:'greens_in_regulation',label:'Greens in regulation'},{id:'birdies',label:'Birdies'},{id:'pars',label:'Pars'},
  ],
  triathlon:[
    {id:'swim_seconds',label:'Swim time',unit:'sec',aggregation:'best'},{id:'bike_seconds',label:'Bike time',unit:'sec',aggregation:'best'},
    {id:'run_seconds',label:'Run time',unit:'sec',aggregation:'best'},{id:'total_seconds',label:'Total time',unit:'sec',aggregation:'best'},
    {id:'transition_seconds',label:'Transition time',unit:'sec',aggregation:'best'},{id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  squash:[
    {id:'points_won',label:'Points won'},{id:'winners',label:'Winners'},{id:'unforced_errors',label:'Unforced errors'},
    {id:'aces',label:'Aces'},{id:'games_won',label:'Games won'},{id:'matches_won',label:'Matches won'},
  ],
  sailing:[
    {id:'finish_place',label:'Finish place',aggregation:'best'},{id:'points',label:'Points'},{id:'penalties',label:'Penalties'},
    {id:'wind_speed',label:'Wind speed',unit:'kn',aggregation:'average'},{id:'races',label:'Races'},
  ],
  canoeing:[
    {id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'},{id:'distance_m',label:'Distance',unit:'m'},
    {id:'stroke_rate',label:'Stroke rate',unit:'spm',aggregation:'average'},{id:'penalties',label:'Penalties'},
    {id:'finish_place',label:'Finish place',aggregation:'best'},
  ],
  chess:[
    {id:'points',label:'Points'},{id:'wins',label:'Wins'},{id:'draws',label:'Draws'},{id:'losses',label:'Losses'},
    {id:'blunders',label:'Blunders'},{id:'accuracy',label:'Accuracy',unit:'%'},
  ],
  esports:[
    {id:'kills',label:'Kills'},{id:'deaths',label:'Deaths'},{id:'assists',label:'Assists'},{id:'objectives',label:'Objectives'},
    {id:'damage',label:'Damage'},{id:'rounds_won',label:'Rounds won'},
  ],
};

const generalStatistics:SportStatistic[] = [
  {id:'points',label:'Points'},{id:'assists',label:'Assists'},{id:'minutes',label:'Minutes',unit:'min'},
  {id:'wins',label:'Wins'},{id:'errors',label:'Errors'},
];

export function sportStatistics(sportId:string):SportStatistic[] {
  return statistics[sportId]||generalStatistics;
}
