import type {Database} from '../worker/index.ts';
export interface D1Credentials {accountId:string;databaseId:string;token:string}
type Query={sql:string;params:unknown[]};
type Result={success:boolean;results?:Record<string,unknown>[]};
class RestStatement {
 readonly database:RestDatabase;readonly sql:string;readonly params:unknown[];
 constructor(database:RestDatabase,sql:string,params:unknown[]=[]){this.database=database;this.sql=sql;this.params=params;}
 bind(...params:unknown[]){return new RestStatement(this.database,this.sql,params);}
 async first<T=Record<string,unknown>>():Promise<T|null>{return ((await this.database.execute([this]))[0].results?.[0] as T)||null;}
 async all<T=Record<string,unknown>>():Promise<{results:T[]}>{return {results:((await this.database.execute([this]))[0].results||[]) as T[]};}
 async run(){return (await this.database.execute([this]))[0];}
}
class RestDatabase implements Database {
 readonly credentials:D1Credentials;
 constructor(credentials:D1Credentials){this.credentials=credentials;}
 prepare(sql:string){return new RestStatement(this,sql);}
 async execute(queries:Query[]):Promise<Result[]>{
  const {accountId,databaseId,token}=this.credentials;
  const statements=queries.map(({sql,params})=>({sql,params:params.map(value=>value===null?null:String(value))}));
  const response=await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(statements.length===1?statements[0]:{batch:statements}),signal:AbortSignal.timeout(12000)});
  const payload=await response.json() as {success?:boolean;result?:Result[]};
  if(!response.ok||payload.success!==true||!Array.isArray(payload.result)||payload.result.length!==queries.length||payload.result.some(r=>r.success!==true))throw Error('Database request failed');
  return payload.result;
 }
 async batch(statements:ReturnType<Database['prepare']>[]){
  if(statements.some(s=>!(s instanceof RestStatement)||s.database!==this))throw Error('Invalid batch');
  return this.execute(statements as RestStatement[]);
 }
}
export function d1Rest(credentials:D1Credentials):Database{return new RestDatabase(credentials);}
