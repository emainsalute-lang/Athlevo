import type {Client,InValue,ResultSet} from '@libsql/client';

type Prepared={sql:string;args:InValue[]};
const result=(value:ResultSet)=>({success:true,results:value.rows.map(row=>Object.fromEntries(value.columns.map(column=>[column,row[column]]))),meta:{changes:value.rowsAffected,last_row_id:Number(value.lastInsertRowid||0)}});

/** Adapt persistent libSQL to the same transactional interface as our D1 API. */
export function libsqlBinding(client:Pick<Client,'execute'|'batch'>):D1Database{
 const prepare=(sql:string,args:InValue[]=[])=>({
  sql,args,
  bind(...values:InValue[]){return prepare(sql,values)},
  async first(column?:string){const row=result(await client.execute({sql,args})).results[0];return column?row?.[column]??null:row??null},
  async all(){return result(await client.execute({sql,args}))},
  async run(){return result(await client.execute({sql,args}))},
 });
 return {prepare,batch:async(statements:Prepared[])=>statements.length?(await client.batch(statements.map(({sql,args})=>({sql,args})),'write')).map(result):[]} as unknown as D1Database;
}
