const express=require("express");
const session=require("express-session");
const bcrypt=require("bcryptjs");
const {DatabaseSync}=require("node:sqlite");
const path=require("path");

const app=express();
const PORT=process.env.PORT||3001;
const db=new DatabaseSync(path.join(__dirname,"social.db"));
db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 username TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 bio TEXT DEFAULT '',
 avatar TEXT DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS posts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 content TEXT NOT NULL,
 image TEXT DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS comments(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 post_id INTEGER NOT NULL,
 user_id INTEGER NOT NULL,
 content TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS likes(
 user_id INTEGER NOT NULL,
 post_id INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,post_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(post_id) REFERENCES posts(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS follows(
 follower_id INTEGER NOT NULL,
 following_id INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(follower_id,following_id),
 CHECK(follower_id<>following_id),
 FOREIGN KEY(follower_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(following_id) REFERENCES users(id) ON DELETE CASCADE
);
`);

function seed(){
 const count=db.prepare("SELECT COUNT(*) count FROM users").get().count;
 if(count) return;
 const hash=bcrypt.hashSync("demo1234",10);
 const insert=db.prepare("INSERT INTO users(name,username,email,password_hash,bio,avatar) VALUES(?,?,?,?,?,?)");
 const a=insert.run("Ayush Tyagi","ayush","ayush@example.com",hash,"Building practical products with code.","https://i.pravatar.cc/160?img=12");
 const b=insert.run("Maya Sharma","maya","maya@example.com",hash,"Design, coffee & tiny experiments.","https://i.pravatar.cc/160?img=47");
 const c=insert.run("Rohan Mehta","rohan","rohan@example.com",hash,"Frontend developer • photography.","https://i.pravatar.cc/160?img=33");
 const post=db.prepare("INSERT INTO posts(user_id,content,image) VALUES(?,?,?)");
 post.run(a.lastInsertRowid,"Just shipped a new full-stack project. Small steps, real progress. 🚀","");
 post.run(b.lastInsertRowid,"A clean desk makes a surprisingly big difference to my focus today.","https://images.unsplash.com/photo-1497215842964-222b430dc094?auto=format&fit=crop&w=1200&q=85");
 post.run(c.lastInsertRowid,"Golden hour walks never get old.","https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85");
 db.prepare("INSERT INTO follows(follower_id,following_id) VALUES(?,?)").run(a.lastInsertRowid,b.lastInsertRowid);
}
seed();

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.use(session({
 secret:process.env.SESSION_SECRET||"codealpha-social-demo-secret-change-me",
 resave:false,saveUninitialized:false,
 cookie:{httpOnly:true,sameSite:"lax",maxAge:1000*60*60*8}
}));
app.use(express.static(path.join(__dirname,"public")));

const auth=(req,res,next)=>{
 if(!req.session.userId)return res.status(401).json({error:"Please login first."});
 next();
};

function publicUser(id){
 return db.prepare("SELECT id,name,username,bio,avatar FROM users WHERE id=?").get(id);
}

app.get("/api/me",(req,res)=>{
 res.json({user:req.session.userId?publicUser(req.session.userId):null});
});

app.post("/api/register",(req,res)=>{
 const {name,username,email,password}=req.body;
 if(!name||!username||!email||!password||password.length<6)
  return res.status(400).json({error:"Name, username, email and 6+ character password are required."});
 const cleanUser=username.trim().toLowerCase().replace(/[^a-z0-9_]/g,"");
 if(cleanUser.length<3)return res.status(400).json({error:"Username must contain at least 3 letters/numbers."});
 try{
  const result=db.prepare("INSERT INTO users(name,username,email,password_hash) VALUES(?,?,?,?)")
   .run(name.trim(),cleanUser,email.trim().toLowerCase(),bcrypt.hashSync(password,10));
  req.session.userId=Number(result.lastInsertRowid);
  res.status(201).json({user:publicUser(req.session.userId)});
 }catch(e){res.status(409).json({error:"Username or email is already registered."});}
});

app.post("/api/login",(req,res)=>{
 const user=db.prepare("SELECT * FROM users WHERE email=? OR username=?")
   .get((req.body.email||"").trim().toLowerCase(),(req.body.email||"").trim().toLowerCase());
 if(!user||!bcrypt.compareSync(req.body.password||"",user.password_hash))
  return res.status(401).json({error:"Invalid username/email or password."});
 req.session.userId=user.id;
 res.json({user:publicUser(user.id)});
});

app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({success:true})));

app.get("/api/feed",auth,(req,res)=>{
 const rows=db.prepare(`
 SELECT p.id,p.content,p.image,p.created_at,
 u.id user_id,u.name,u.username,u.avatar,
 (SELECT COUNT(*) FROM likes l WHERE l.post_id=p.id) like_count,
 EXISTS(SELECT 1 FROM likes l2 WHERE l2.post_id=p.id AND l2.user_id=?) liked,
 (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) comment_count,
 EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.following_id=u.id) following
 FROM posts p JOIN users u ON u.id=p.user_id
 ORDER BY p.id DESC`).all(req.session.userId,req.session.userId);
 res.json(rows);
});

app.get("/api/posts/:id/comments",(req,res)=>{
 const rows=db.prepare(`
 SELECT c.id,c.content,c.created_at,u.id user_id,u.name,u.username,u.avatar
 FROM comments c JOIN users u ON u.id=c.user_id
 WHERE c.post_id=? ORDER BY c.id ASC`).all(req.params.id);
 res.json(rows);
});

app.post("/api/posts",auth,(req,res)=>{
 const {content,image=""}=req.body;
 if(!content||!content.trim())return res.status(400).json({error:"Post content cannot be empty."});
 const result=db.prepare("INSERT INTO posts(user_id,content,image) VALUES(?,?,?)")
   .run(req.session.userId,content.trim(),image.trim());
 res.status(201).json({id:Number(result.lastInsertRowid)});
});

app.post("/api/posts/:id/like",auth,(req,res)=>{
 const exists=db.prepare("SELECT 1 FROM likes WHERE user_id=? AND post_id=?").get(req.session.userId,req.params.id);
 if(exists)db.prepare("DELETE FROM likes WHERE user_id=? AND post_id=?").run(req.session.userId,req.params.id);
 else db.prepare("INSERT INTO likes(user_id,post_id) VALUES(?,?)").run(req.session.userId,req.params.id);
 const count=db.prepare("SELECT COUNT(*) count FROM likes WHERE post_id=?").get(req.params.id).count;
 res.json({liked:!exists,count});
});

app.post("/api/posts/:id/comments",auth,(req,res)=>{
 const content=(req.body.content||"").trim();
 if(!content)return res.status(400).json({error:"Comment cannot be empty."});
 const result=db.prepare("INSERT INTO comments(post_id,user_id,content) VALUES(?,?,?)")
  .run(req.params.id,req.session.userId,content);
 res.status(201).json({id:Number(result.lastInsertRowid)});
});

app.post("/api/users/:id/follow",auth,(req,res)=>{
 if(Number(req.params.id)===req.session.userId)return res.status(400).json({error:"You cannot follow yourself."});
 const exists=db.prepare("SELECT 1 FROM follows WHERE follower_id=? AND following_id=?")
  .get(req.session.userId,req.params.id);
 if(exists)db.prepare("DELETE FROM follows WHERE follower_id=? AND following_id=?").run(req.session.userId,req.params.id);
 else db.prepare("INSERT INTO follows(follower_id,following_id) VALUES(?,?)").run(req.session.userId,req.params.id);
 res.json({following:!exists});
});

app.get("/api/users/:username",(req,res)=>{
 const user=db.prepare("SELECT id,name,username,bio,avatar,created_at FROM users WHERE username=?")
   .get(req.params.username.toLowerCase());
 if(!user)return res.status(404).json({error:"User not found."});
 user.followers=db.prepare("SELECT COUNT(*) count FROM follows WHERE following_id=?").get(user.id).count;
 user.followingCount=db.prepare("SELECT COUNT(*) count FROM follows WHERE follower_id=?").get(user.id).count;
 user.posts=db.prepare("SELECT COUNT(*) count FROM posts WHERE user_id=?").get(user.id).count;
 user.isFollowing=!!req.session.userId && !!db.prepare("SELECT 1 FROM follows WHERE follower_id=? AND following_id=?")
   .get(req.session.userId,user.id);
 res.json(user);
});

app.get("/api/users/:username/posts",(req,res)=>{
 const user=db.prepare("SELECT id FROM users WHERE username=?").get(req.params.username.toLowerCase());
 if(!user)return res.status(404).json({error:"User not found."});
 res.json(db.prepare(`
 SELECT p.id,p.content,p.image,p.created_at,
 (SELECT COUNT(*) FROM likes l WHERE l.post_id=p.id) like_count
 FROM posts p WHERE p.user_id=? ORDER BY p.id DESC`).all(user.id));
});

app.use((req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`NOVA Social running at http://localhost:${PORT}`));
