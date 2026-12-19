'use strict'
const {open}=require('../app/storage.cjs')
for(const mode of ['local','practice']){
 const s=open(mode)
 try{console.log(s.scope,'SQLite',s.row('PRAGMA quick_check').quick_check)}
 finally{s.close()}
}
