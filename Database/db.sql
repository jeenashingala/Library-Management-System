CREATE DATABASE library_management_system;
USE library_management_system;

CREATE TABLE USERS (
	user_id int auto_increment primary key,
    name varchar(100) not null,
    email varchar(100) unique,
    password varchar(255) not null,
    role enum('Admin', 'Librarian', 'Member') not null,
    createdAt datetime default current_timestamp
);

CREATE TABLE MEMBERS (
	member_id int auto_increment primary key,
    user_id int unique,
    phone varchar(15),
    address varchar(255),
    membershipDate date,
    membershipExpiry date,
    status enum('Active', 'Inactive') default 'Active',
    
    foreign key(user_id) references users(user_id)
    on delete cascade
    on update cascade
);

CREATE TABLE AUTHORS (
	authorId int auto_increment primary key,
    authorName varchar(100) not null
);

CREATE TABLE CATEGORIES (
	categoryId int auto_increment primary key,
    categoryName varchar(100) not null,
    description text
);

CREATE TABLE BOOKS (
	bookId int auto_increment primary key,
    isbn varchar(100) unique,
    title varchar(200) not null,
    authorId int,
    categoryId int,
    publisher varchar(100),
    publicationYear year,
    description text,
    
    foreign key (authorId) references Authors(authorId)
    on delete set null
    on update cascade,
    
    foreign key (categoryId) references Categories(categoryId)
    on delete set null
    on update cascade
);

CREATE TABLE BookCopies(
	CopyId int auto_increment primary key,
    bookId int not null,
    AccessionNumber VARCHAR(50) UNIQUE NOT NULL,
    Status ENUM('Available', 'Issued', 'Damaged', 'Lost')
        DEFAULT 'Available',

    FOREIGN KEY (BookID) REFERENCES Books(BookID)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE BookIssues(
    IssueId int auto_increment primary key,
    CopyId int not null,
    MemberId int not null,
    IssueDate date not null,
    DueDate date not null,
    ReturnDate date,
    Status enum('Issued', 'Returned', 'Overdue') default 'Issued',

    foreign key (CopyId) references BookCopies(CopyId)
        on delete restrict
        on update cascade,

    foreign key (MemberId) references Members(Member_Id)
        on delete restrict
        on update cascade
);

CREATE TABLE Reservations(
    ReservationId int auto_increment primary key,
    BookId int not null,
    MemberId int not null,
    ReservationDate datetime default current_timestamp,
    Status enum('Pending', 'Approved', 'Cancelled', 'Completed') default 'Pending',

    foreign key (BookId) references Books(BookId)
        on delete cascade
        on update cascade,

    foreign key (MemberId) references Members(Member_Id)
        on delete cascade
        on update cascade
);

CREATE TABLE Fines(
    FineId int auto_increment primary key,
    IssueId int unique not null,
    Amount decimal(10,2) not null,
    PaymentStatus enum('Pending', 'Paid') default 'Pending',
    PaymentDate date,

    foreign key (IssueId) references BookIssues(IssueId)
        on delete cascade
        on update cascade
);