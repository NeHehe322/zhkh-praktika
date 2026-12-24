IF DB_ID('ZHKHSupport') IS NOT NULL
BEGIN
    ALTER DATABASE ZHKHSupport SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE ZHKHSupport;
END
GO

CREATE DATABASE ZHKHSupport COLLATE Cyrillic_General_100_CI_AS;
GO

USE ZHKHSupport;
GO

CREATE TABLE dbo.Categories
(
    CategoryID   INT            IDENTITY(1,1) NOT NULL,
    CategoryName NVARCHAR(100)  NOT NULL,
    CONSTRAINT PK_Categories      PRIMARY KEY CLUSTERED (CategoryID),
    CONSTRAINT UQ_Categories_Name UNIQUE (CategoryName)
);
GO

CREATE TABLE dbo.Services
(
    ServiceID   INT            IDENTITY(1,1) NOT NULL,
    CategoryID  INT            NOT NULL,
    Title       NVARCHAR(150)  NOT NULL,
    Description NVARCHAR(500)  NULL,
    Price       DECIMAL(10,2)  NOT NULL,
    ImageURL    NVARCHAR(255)  NULL,
    CONSTRAINT PK_Services         PRIMARY KEY CLUSTERED (ServiceID),
    CONSTRAINT FK_Services_Categories FOREIGN KEY (CategoryID)
        REFERENCES dbo.Categories (CategoryID),
    CONSTRAINT CK_Services_Price   CHECK (Price >= 0)
);
GO

CREATE TABLE dbo.Statuses
(
    StatusID   INT           IDENTITY(1,1) NOT NULL,
    StatusName NVARCHAR(50)  NOT NULL,
    CONSTRAINT PK_Statuses         PRIMARY KEY CLUSTERED (StatusID),
    CONSTRAINT UQ_Statuses_Name    UNIQUE (StatusName)
);
GO

CREATE TABLE dbo.Orders
(
    OrderID     INT           IDENTITY(1,1) NOT NULL,
    ServiceID   INT           NOT NULL,
    StatusID    INT           NOT NULL DEFAULT 1,
    ClientName  NVARCHAR(100) NOT NULL,
    ClientPhone VARCHAR(20)   NOT NULL,
    OrderDate   DATETIME      NOT NULL,
    Comment     NVARCHAR(500) NULL,
    CreatedAt   DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT PK_Orders            PRIMARY KEY CLUSTERED (OrderID),
    CONSTRAINT CK_Orders_ClientName CHECK (LEN(LTRIM(RTRIM(ClientName))) > 0),
    CONSTRAINT FK_Orders_Services   FOREIGN KEY (ServiceID)
        REFERENCES dbo.Services (ServiceID),
    CONSTRAINT FK_Orders_Statuses   FOREIGN KEY (StatusID)
        REFERENCES dbo.Statuses (StatusID)
);
GO

CREATE NONCLUSTERED INDEX IX_Services_CategoryID ON dbo.Services (CategoryID);
GO

CREATE NONCLUSTERED INDEX IX_Orders_ServiceID ON dbo.Orders (ServiceID);
GO

CREATE NONCLUSTERED INDEX IX_Orders_StatusID ON dbo.Orders (StatusID);
GO

CREATE NONCLUSTERED INDEX IX_Orders_CreatedAt ON dbo.Orders (CreatedAt);
GO

INSERT INTO dbo.Statuses (StatusName)
VALUES (N'Новая'), (N'В работе'), (N'Выполнена'), (N'Отменена');
GO

INSERT INTO dbo.Categories (CategoryName)
VALUES (N'Аварийная служба'), (N'Платные услуги'), (N'Показания счётчиков'), (N'Договор и подключение');
GO

INSERT INTO dbo.Services (CategoryID, Title, Description, Price, ImageURL)
VALUES
 (1, N'Аварийный вызов сантехника',
      N'Устранение течей, засоров и аварий сантехники в кратчайшие сроки.',
      0,      N'/img/services/plumber.png'),
 (1, N'Ремонт электрики в квартире',
      N'Замена автоматов, розеток, устранение короткого замыкания.',
      1500,   N'/img/services/electric.png'),
 (1, N'Устранение аварии на теплосети',
      N'Выезд аварийной бригады, перекрытие задвижек, опрессовка.',
      0,      N'/img/services/heat.png'),
 (2, N'Промывка системы отопления',
      N'Промывка и опрессовка радиаторов и стояков перед отопительным сезоном.',
      3500,   N'/img/services/flush.png'),
 (2, N'Техобслуживание прибора учёта',
      N'Поверка, замена и пуско-наладка счётчиков воды и тепла.',
      2000,   N'/img/services/meter.png'),
 (2, N'Установка и обслуживание кондиционера',
      N'Монтаж сплит-системы, заправка фреоном, чистка фильтров.',
      4500,   NULL),
 (3, N'Передать показания счётчиков',
      N'Приём и внесение показаний ИПУ в расчётный центр.',
      0,      N'/img/services/readings.png'),
 (4, N'Заключение договора обслуживания',
      N'Оформление договора с личным кабинетом абонента.',
      500,    N'/img/services/contract.png');
GO

INSERT INTO dbo.Orders (ServiceID, StatusID, ClientName, ClientPhone, OrderDate, Comment)
VALUES
 (1, 1, N'Иванов Пётр Сергеевич',    N'+7 (918) 123-45-67', '20270115 10:00', N'Течёт кран на кухне.'),
 (2, 2, N'Петрова Анна Викторовна',  N'+7 (909) 987-65-43', '20270116 14:30', NULL),
 (4, 3, N'Сидоров Максим Андреевич', N'+7 (928) 555-11-22', '20270110 09:00', N'Просьба сделать во вторник.'),
 (7, 1, N'Кузнецова Ольга Павловна', N'+7 (918) 777-33-11', '20270120 18:00', NULL),
 (5, 4, N'Смирнов Денис Игоревич',   N'+7 (960) 222-22-22', '20270108 11:00', N'Перенесено по просьбе клиента.');
GO

/*
SELECT o.OrderID,
       s.Title      AS [Услуга],
       st.StatusName AS [Статус],
       o.ClientName,
       o.ClientPhone,
       o.OrderDate,
       o.Comment,
       o.CreatedAt
FROM dbo.Orders AS o
    INNER JOIN dbo.Services AS s  ON o.ServiceID  = s.ServiceID
    INNER JOIN dbo.Statuses AS st ON o.StatusID   = st.StatusID
ORDER BY o.CreatedAt DESC;

SELECT s.ServiceID, s.Title, s.Description, s.Price, s.ImageURL,
       c.CategoryName
FROM dbo.Services AS s
    INNER JOIN dbo.Categories AS c ON s.CategoryID = c.CategoryID
WHERE c.CategoryName = N'Аварийная служба'
ORDER BY s.Title;

UPDATE dbo.Orders
SET StatusID = 2
WHERE OrderID = 1;

DELETE FROM dbo.Orders
WHERE OrderID = 5;
*/
GO
